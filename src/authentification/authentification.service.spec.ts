import { EmailService } from '../commun/courriel/service-courriel';
import { HashingService } from '../commun/securite/service-hachage';
import { Clock } from '../commun/temps/horloge';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { AuthenticationService } from './authentification.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import { Session } from './entities/session.entity';
import { TokensService } from './jetons.service';
import { SessionsRepository } from './sessions.repository';

const NOW = new Date('2026-12-10T10:00:00Z');
const CONTEXT = { ip: '1.2.3.4', userAgent: 'test' };

const aUser = (override: Partial<User> = {}): User =>
  ({
    id: 'u1',
    email: 'awa.diop@ecole.sn',
    firstName: 'Awa',
    lastName: 'Diop',
    active: true,
    mustChangePassword: false,
    passwordHash: 'hache:Secret-Solide-2026',
    failedLoginAttempts: 0,
    lockedUntil: null,
    sessionsValidSince: null,
    ...override,
  }) as User;

const uneSession = (override: Partial<Session> = {}): Session =>
  ({
    id: 's1',
    userId: 'u1',
    family: 'f1',
    tokenHash: 'empreinte:token',
    expiresAt: new Date(NOW.getTime() + 3600_000),
    usedAt: null,
    revokedAt: null,
    createdAt: new Date(NOW.getTime() - 60_000),
    ...override,
  }) as Session;

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('AuthenticationService', () => {
  let service: AuthenticationService;
  let users: jest.Mocked<UsersService>;
  let sessions: jest.Mocked<SessionsRepository>;
  let hashing: jest.Mocked<HashingService>;
  let email: jest.Mocked<EmailService>;

  beforeEach(() => {
    users = {
      findForLogin: jest.fn(),
      findForLoginById: jest.fn(),
      findActive: jest.fn(),
      find: jest.fn(),
      recordLoginFailure: jest.fn(),
      lockLogin: jest.fn(),
      recordSuccessfulLogin: jest.fn(),
      replacePasswordHash: jest.fn(),
      changePassword: jest.fn(),
      update: jest.fn(async (_id, fields) => aUser(fields)),
    } as unknown as jest.Mocked<UsersService>;
    sessions = {
      create: jest.fn(),
      findByHash: jest.fn(),
      markUsed: jest.fn(),
      revokeFamily: jest.fn(),
    } as unknown as jest.Mocked<SessionsRepository>;
    hashing = {
      hashPassword: jest.fn(async (password: string) => `hache:${password}`),
      verify: jest.fn(
        async (password: string, hashed: string) =>
          hashed === `hache:${password}`,
      ),
      mustBeRehashed: jest.fn().mockReturnValue(false),
      hash: jest.fn((value: string) => `empreinte:${value}`),
      generateToken: jest.fn().mockReturnValue('token'),
    } as unknown as jest.Mocked<HashingService>;
    email = {
      send: jest.fn(),
    } as unknown as jest.Mocked<EmailService>;
    const tokens = {
      signAccess: jest.fn().mockResolvedValue('jwt'),
    } as unknown as TokensService;
    const clock = { now: () => NOW } as Clock;

    service = new AuthenticationService(
      users,
      sessions,
      tokens,
      hashing,
      email,
      clock,
      new AuthenticationConfiguration(),
    );
  });

  describe('login', () => {
    it('ouvre une session avec les bons identifiants', async () => {
      users.findForLogin.mockResolvedValue(aUser());

      const session = await service.login(
        'awa.diop@ecole.sn',
        'Secret-Solide-2026',
        CONTEXT,
      );

      expect(session).toMatchObject({
        accessToken: 'jwt',
        refreshToken: 'token',
        expiresIn: 900,
      });
      expect(sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({
          userId: 'u1',
          tokenHash: 'empreinte:token',
          ip: '1.2.3.4',
        }),
      );
      expect(users.recordSuccessfulLogin).toHaveBeenCalledWith('u1');
    });

    it('refuse un mauvais mot de passe et compte l’échec', async () => {
      users.findForLogin.mockResolvedValue(aUser());
      users.recordLoginFailure.mockResolvedValue(1);

      await expect(
        service.login('awa.diop@ecole.sn', 'false', CONTEXT),
      ).rejects.toEqual(codeDe('INVALID_CREDENTIALS'));
      expect(users.recordLoginFailure).toHaveBeenCalledWith('u1');
      expect(users.lockLogin).not.toHaveBeenCalled();
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('renvoie la même erreur pour un compte inconnu et calcule quand même un hachage', async () => {
      users.findForLogin.mockResolvedValue(null);

      await expect(
        service.login('inconnu@ecole.sn', 'nimporte', CONTEXT),
      ).rejects.toEqual(codeDe('INVALID_CREDENTIALS'));
      expect(hashing.verify).toHaveBeenCalledTimes(1);
      expect(users.recordLoginFailure).not.toHaveBeenCalled();
    });

    it('refuse un compte désactivé même avec le bon mot de passe', async () => {
      users.findForLogin.mockResolvedValue(aUser({ active: false }));

      await expect(
        service.login('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXT),
      ).rejects.toEqual(codeDe('INVALID_CREDENTIALS'));
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('verrouille le compte au cinquième échec', async () => {
      users.findForLogin.mockResolvedValue(aUser());
      users.recordLoginFailure.mockResolvedValue(5);

      await expect(
        service.login('awa.diop@ecole.sn', 'false', CONTEXT),
      ).rejects.toEqual(codeDe('INVALID_CREDENTIALS'));

      expect(users.lockLogin).toHaveBeenCalledWith(
        'u1',
        new Date(NOW.getTime() + 15 * 60_000),
      );
    });

    it('refuse un compte verrouillé même avec le bon mot de passe, sans message distinct', async () => {
      users.findForLogin.mockResolvedValue(
        aUser({
          lockedUntil: new Date(NOW.getTime() + 60_000),
        }),
      );

      await expect(
        service.login('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXT),
      ).rejects.toEqual(codeDe('INVALID_CREDENTIALS'));
      expect(users.recordLoginFailure).not.toHaveBeenCalled();
    });

    it('accepte à nouveau le compte une fois le verrouillage expiré', async () => {
      users.findForLogin.mockResolvedValue(
        aUser({
          lockedUntil: new Date(NOW.getTime() - 1000),
        }),
      );

      await expect(
        service.login('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXT),
      ).resolves.toBeDefined();
    });

    it('ré-hache un mot de passe stocké avec d’anciens paramètres', async () => {
      users.findForLogin.mockResolvedValue(aUser());
      hashing.mustBeRehashed.mockReturnValue(true);

      await service.login('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXT);

      expect(users.replacePasswordHash).toHaveBeenCalledWith(
        'u1',
        'hache:Secret-Solide-2026',
      );
    });
  });

  describe('refresh', () => {
    beforeEach(() => {
      users.findActive.mockResolvedValue(aUser());
      sessions.markUsed.mockResolvedValue(true);
    });

    it('échange le jeton contre un nouveau de la même famille (rotation)', async () => {
      sessions.findByHash.mockResolvedValue(uneSession());

      const result = await service.refresh('old', CONTEXT);

      expect(sessions.markUsed).toHaveBeenCalledWith('s1', NOW);
      expect(sessions.create).toHaveBeenCalledWith(
        expect.objectContaining({ family: 'f1' }),
      );
      expect(result.accessToken).toBe('jwt');
    });

    it.each([[undefined], ['inconnu']])(
      'refuse un jeton absent ou inconnu (%s)',
      async (token) => {
        sessions.findByHash.mockResolvedValue(null);

        await expect(service.refresh(token, CONTEXT)).rejects.toEqual(
          codeDe('INVALID_SESSION'),
        );
      },
    );

    it('refuse un jeton expiré ou révoqué', async () => {
      sessions.findByHash.mockResolvedValueOnce(
        uneSession({ expiresAt: new Date(NOW.getTime() - 1) }),
      );
      sessions.findByHash.mockResolvedValueOnce(uneSession({ revokedAt: NOW }));

      await expect(service.refresh('a', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
      await expect(service.refresh('b', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('révoque toute la famille quand un jeton déjà utilisé est rejoué (vol)', async () => {
      sessions.findByHash.mockResolvedValue(
        uneSession({ usedAt: new Date(NOW.getTime() - 1000) }),
      );

      await expect(service.refresh('vole', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
      expect(sessions.revokeFamily).toHaveBeenCalledWith('f1', NOW);
      expect(sessions.create).not.toHaveBeenCalled();
    });

    it('traite deux échanges simultanés comme un rejeu : un seul gagne', async () => {
      sessions.findByHash.mockResolvedValue(uneSession());
      sessions.markUsed.mockResolvedValue(false);

      await expect(service.refresh('x', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
      expect(sessions.revokeFamily).toHaveBeenCalled();
    });

    it('refuse si le compte est désactivé ou supprimé', async () => {
      sessions.findByHash.mockResolvedValue(uneSession());
      users.findActive.mockResolvedValue(null);

      await expect(service.refresh('x', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
      expect(sessions.revokeFamily).toHaveBeenCalled();
    });

    it('refuse une session ouverte avant la coupure des sessions du compte', async () => {
      sessions.findByHash.mockResolvedValue(uneSession());
      users.findActive.mockResolvedValue(aUser({ sessionsValidSince: NOW }));

      await expect(service.refresh('x', CONTEXT)).rejects.toEqual(
        codeDe('INVALID_SESSION'),
      );
    });
  });

  describe('logout', () => {
    it('révoque la famille du jeton', async () => {
      sessions.findByHash.mockResolvedValue(uneSession());

      await service.logout('token');

      expect(sessions.revokeFamily).toHaveBeenCalledWith('f1', NOW);
    });

    it('ne fait rien sans jeton ni pour un jeton inconnu', async () => {
      sessions.findByHash.mockResolvedValue(null);

      await service.logout(undefined);
      await service.logout('inconnu');

      expect(sessions.revokeFamily).not.toHaveBeenCalled();
    });
  });

  describe('updateMyProfile', () => {
    beforeEach(() => users.findForLoginById.mockResolvedValue(aUser()));

    it('change le prénom et le nom sans mot de passe', async () => {
      const result = await service.updateMyProfile('u1', {
        firstName: 'Fatou',
        lastName: 'Sow',
      });

      expect(users.update).toHaveBeenCalledWith(
        'u1',
        { firstName: 'Fatou', lastName: 'Sow' },
        'u1',
      );
      expect(result.firstName).toBe('Fatou');
      expect(email.send).not.toHaveBeenCalled();
    });

    it("exige le mot de passe actuel pour changer d'e-mail", async () => {
      await expect(
        service.updateMyProfile('u1', { email: 'nouveau@ecole.sn' }),
      ).rejects.toEqual(codeDe('OLD_PASSWORD_INCORRECT'));
      await expect(
        service.updateMyProfile('u1', {
          email: 'nouveau@ecole.sn',
          currentPassword: 'false',
        }),
      ).rejects.toEqual(codeDe('OLD_PASSWORD_INCORRECT'));
      expect(users.update).not.toHaveBeenCalled();
    });

    it("change d'e-mail avec le bon mot de passe et prévient l'ancienne adresse", async () => {
      await service.updateMyProfile('u1', {
        email: 'nouveau@ecole.sn',
        currentPassword: 'Secret-Solide-2026',
      });

      expect(users.update).toHaveBeenCalledWith(
        'u1',
        { email: 'nouveau@ecole.sn' },
        'u1',
      );
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({ recipient: 'awa.diop@ecole.sn' }),
      );
    });

    it("n'exige rien quand l'e-mail reste le même", async () => {
      await expect(
        service.updateMyProfile('u1', { email: 'awa.diop@ecole.sn' }),
      ).resolves.toBeDefined();
      expect(email.send).not.toHaveBeenCalled();
    });
  });

  describe('changePassword', () => {
    beforeEach(() => {
      users.findForLoginById.mockResolvedValue(aUser());
      users.find.mockResolvedValue(aUser());
    });

    it('change le mot de passe, notifie par courriel et ouvre une nouvelle session', async () => {
      const result = await service.changePassword(
        'u1',
        'Secret-Solide-2026',
        'Un-Tout-Nouveau-Mdp-88',
        CONTEXT,
      );

      expect(users.changePassword).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
      expect(email.send).toHaveBeenCalledWith(
        expect.objectContaining({ recipient: 'awa.diop@ecole.sn' }),
      );
      expect(result.refreshToken).toBe('token');
    });

    it('n’exige pas l’ancien mot de passe au premier changement obligatoire', async () => {
      users.findForLoginById.mockResolvedValue(
        aUser({ mustChangePassword: true }),
      );

      await service.changePassword(
        'u1',
        undefined,
        'Un-Tout-Nouveau-Mdp-88',
        CONTEXT,
      );

      expect(users.changePassword).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
    });

    it('exige l’ancien mot de passe hors premier changement', async () => {
      await expect(
        service.changePassword('u1', null, 'Un-Tout-Nouveau-Mdp-88', CONTEXT),
      ).rejects.toEqual(codeDe('OLD_PASSWORD_INCORRECT'));
    });

    it('refuse un ancien mot de passe incorrect', async () => {
      await expect(
        service.changePassword(
          'u1',
          'false',
          'Un-Tout-Nouveau-Mdp-88',
          CONTEXT,
        ),
      ).rejects.toEqual(codeDe('OLD_PASSWORD_INCORRECT'));
      expect(users.changePassword).not.toHaveBeenCalled();
    });

    it('refuse un nouveau mot de passe faible ou identique à l’ancien', async () => {
      await expect(
        service.changePassword('u1', 'Secret-Solide-2026', 'court', CONTEXT),
      ).rejects.toEqual(codeDe('WEAK_PASSWORD'));
      await expect(
        service.changePassword(
          'u1',
          'Secret-Solide-2026',
          'Secret-Solide-2026',
          CONTEXT,
        ),
      ).rejects.toEqual(codeDe('WEAK_PASSWORD'));
      expect(users.changePassword).not.toHaveBeenCalled();
    });

    it('réussit même si le courriel de notification échoue', async () => {
      email.send.mockRejectedValue(new Error('indisponible'));

      await expect(
        service.changePassword(
          'u1',
          'Secret-Solide-2026',
          'Un-Tout-Nouveau-Mdp-88',
          CONTEXT,
        ),
      ).resolves.toBeDefined();
    });
  });
});
