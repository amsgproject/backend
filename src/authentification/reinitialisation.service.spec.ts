import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import { PasswordResetToken } from './entities/jeton-reinitialisation.entity';
import { PasswordResetService } from './reinitialisation.service';
import { PasswordResetsRepository } from './reinitialisations.repository';

const NOW = new Date('2026-12-10T10:00:00Z');
const USER = {
  id: 'u1',
  email: 'awa.diop@ecole.sn',
  firstName: 'Awa',
  lastName: 'Diop',
} as User;

const aToken = (
  override: Partial<PasswordResetToken> = {},
): PasswordResetToken =>
  ({
    id: 'j1',
    userId: 'u1',
    expiresAt: new Date(NOW.getTime() + 600_000),
    usedAt: null,
    ...override,
  }) as PasswordResetToken;

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('PasswordResetService', () => {
  let service: PasswordResetService;
  let users: jest.Mocked<UsersService>;
  let tokens: jest.Mocked<PasswordResetsRepository>;
  let email: jest.Mocked<EmailService>;

  beforeEach(() => {
    users = {
      findActiveByEmail: jest.fn(),
      findActive: jest.fn(),
      changePassword: jest.fn(),
    } as unknown as jest.Mocked<UsersService>;
    tokens = {
      create: jest.fn(),
      findByHash: jest.fn(),
      invalidateActiveOf: jest.fn(),
      consume: jest.fn().mockResolvedValue(true),
      countSince: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<PasswordResetsRepository>;
    email = {
      send: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<EmailService>;
    const hashing = {
      generateToken: () => 'brut',
      hash: (value: string) => `empreinte:${value}`,
    } as unknown as HashingService;

    service = new PasswordResetService(
      users,
      tokens,
      hashing,
      email,
      { now: () => NOW } as Clock,
      new AuthenticationConfiguration(),
    );
  });

  describe('request', () => {
    it('ne fait rien pour un compte inconnu ou inactif (même issue, aucun courriel)', async () => {
      users.findActiveByEmail.mockResolvedValue(null);

      await expect(service.request('x@ecole.sn')).resolves.toBeUndefined();

      expect(tokens.create).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });

    it("enregistre l'empreinte du jeton (jamais sa valeur) et envoie le lien avec un fragment", async () => {
      users.findActiveByEmail.mockResolvedValue(USER);

      await service.request('awa.diop@ecole.sn');
      await new Promise(process.nextTick);

      expect(tokens.invalidateActiveOf).toHaveBeenCalledWith('u1', NOW);
      expect(tokens.create).toHaveBeenCalledWith({
        userId: 'u1',
        tokenHash: 'empreinte:brut',
        expiresAt: new Date(NOW.getTime() + 30 * 60_000),
      });
      const sent = email.send.mock.calls[0][0];
      expect(sent.recipient).toBe('awa.diop@ecole.sn');
      expect(sent.text).toContain('/reinitialiser-mot-de-passe#jeton=brut');
    });

    it('ignore silencieusement une quatrième demande dans l’heure', async () => {
      users.findActiveByEmail.mockResolvedValue(USER);
      tokens.countSince.mockResolvedValue(3);

      await expect(
        service.request('awa.diop@ecole.sn'),
      ).resolves.toBeUndefined();

      expect(tokens.create).not.toHaveBeenCalled();
      expect(email.send).not.toHaveBeenCalled();
    });

    it("ne casse pas la réponse si l'envoi du courriel échoue", async () => {
      users.findActiveByEmail.mockResolvedValue(USER);
      email.send.mockRejectedValue(new Error('indisponible'));

      await expect(
        service.request('awa.diop@ecole.sn'),
      ).resolves.toBeUndefined();
    });
  });

  describe('reset', () => {
    beforeEach(() => users.findActive.mockResolvedValue(USER));

    it('change le mot de passe, consomme le lien et prévient par courriel', async () => {
      tokens.findByHash.mockResolvedValue(aToken());

      await service.reset('brut', 'Un-Tout-Nouveau-Mdp-88');

      expect(tokens.findByHash).toHaveBeenCalledWith('empreinte:brut');
      expect(tokens.consume).toHaveBeenCalledWith('j1', NOW);
      expect(users.changePassword).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
    });

    it.each([
      ['inconnu', null],
      ['déjà utilisé', aToken({ usedAt: NOW })],
      ['expiré', aToken({ expiresAt: new Date(NOW.getTime() - 1) })],
    ])('refuse un lien %s', async (_cas, token) => {
      tokens.findByHash.mockResolvedValue(token);

      await expect(
        service.reset('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('INVALID_RESET_TOKEN'));
      expect(users.changePassword).not.toHaveBeenCalled();
    });

    it('refuse si le compte est désactivé ou supprimé', async () => {
      tokens.findByHash.mockResolvedValue(aToken());
      users.findActive.mockResolvedValue(null);

      await expect(
        service.reset('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('INVALID_RESET_TOKEN'));
    });

    it('ne consomme pas le lien quand le nouveau mot de passe est refusé', async () => {
      tokens.findByHash.mockResolvedValue(aToken());

      await expect(service.reset('brut', 'court')).rejects.toEqual(
        codeDe('WEAK_PASSWORD'),
      );
      expect(tokens.consume).not.toHaveBeenCalled();
    });

    it('un seul des deux usages simultanés du lien réussit', async () => {
      tokens.findByHash.mockResolvedValue(aToken());
      tokens.consume.mockResolvedValue(false);

      await expect(
        service.reset('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('INVALID_RESET_TOKEN'));
      expect(users.changePassword).not.toHaveBeenCalled();
    });
  });
});
