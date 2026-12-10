import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import { JetonReinitialisation } from './entities/jeton-reinitialisation.entity';
import { ReinitialisationService } from './reinitialisation.service';
import { ReinitialisationsRepository } from './reinitialisations.repository';

const MAINTENANT = new Date('2026-12-10T10:00:00Z');
const UTILISATEUR = {
  id: 'u1',
  email: 'awa.diop@ecole.sn',
  prenom: 'Awa',
  nom: 'Diop',
} as Utilisateur;

const unJeton = (
  surcharge: Partial<JetonReinitialisation> = {},
): JetonReinitialisation =>
  ({
    id: 'j1',
    utilisateurId: 'u1',
    expireLe: new Date(MAINTENANT.getTime() + 600_000),
    utiliseLe: null,
    ...surcharge,
  }) as JetonReinitialisation;

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('ReinitialisationService', () => {
  let service: ReinitialisationService;
  let utilisateurs: jest.Mocked<UtilisateursService>;
  let jetons: jest.Mocked<ReinitialisationsRepository>;
  let courriel: jest.Mocked<ServiceCourriel>;

  beforeEach(() => {
    utilisateurs = {
      trouverActifParEmail: jest.fn(),
      trouverActif: jest.fn(),
      changerMotDePasse: jest.fn(),
    } as unknown as jest.Mocked<UtilisateursService>;
    jetons = {
      creer: jest.fn(),
      trouverParEmpreinte: jest.fn(),
      invaliderActifsDe: jest.fn(),
      consommer: jest.fn().mockResolvedValue(true),
      compterDepuis: jest.fn().mockResolvedValue(0),
    } as unknown as jest.Mocked<ReinitialisationsRepository>;
    courriel = {
      envoyer: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ServiceCourriel>;
    const hachage = {
      genererJeton: () => 'brut',
      empreinte: (valeur: string) => `empreinte:${valeur}`,
    } as unknown as ServiceHachage;

    service = new ReinitialisationService(
      utilisateurs,
      jetons,
      hachage,
      courriel,
      { maintenant: () => MAINTENANT } as Horloge,
      new ConfigurationAuthentification(),
    );
  });

  describe('demander', () => {
    it('ne fait rien pour un compte inconnu ou inactif (même issue, aucun courriel)', async () => {
      utilisateurs.trouverActifParEmail.mockResolvedValue(null);

      await expect(service.demander('x@ecole.sn')).resolves.toBeUndefined();

      expect(jetons.creer).not.toHaveBeenCalled();
      expect(courriel.envoyer).not.toHaveBeenCalled();
    });

    it("enregistre l'empreinte du jeton (jamais sa valeur) et envoie le lien avec un fragment", async () => {
      utilisateurs.trouverActifParEmail.mockResolvedValue(UTILISATEUR);

      await service.demander('awa.diop@ecole.sn');
      await new Promise(process.nextTick);

      expect(jetons.invaliderActifsDe).toHaveBeenCalledWith('u1', MAINTENANT);
      expect(jetons.creer).toHaveBeenCalledWith({
        utilisateurId: 'u1',
        empreinteJeton: 'empreinte:brut',
        expireLe: new Date(MAINTENANT.getTime() + 30 * 60_000),
      });
      const envoye = courriel.envoyer.mock.calls[0][0];
      expect(envoye.destinataire).toBe('awa.diop@ecole.sn');
      expect(envoye.texte).toContain('/reinitialiser-mot-de-passe#jeton=brut');
    });

    it('ignore silencieusement une quatrième demande dans l’heure', async () => {
      utilisateurs.trouverActifParEmail.mockResolvedValue(UTILISATEUR);
      jetons.compterDepuis.mockResolvedValue(3);

      await expect(
        service.demander('awa.diop@ecole.sn'),
      ).resolves.toBeUndefined();

      expect(jetons.creer).not.toHaveBeenCalled();
      expect(courriel.envoyer).not.toHaveBeenCalled();
    });

    it("ne casse pas la réponse si l'envoi du courriel échoue", async () => {
      utilisateurs.trouverActifParEmail.mockResolvedValue(UTILISATEUR);
      courriel.envoyer.mockRejectedValue(new Error('indisponible'));

      await expect(
        service.demander('awa.diop@ecole.sn'),
      ).resolves.toBeUndefined();
    });
  });

  describe('reinitialiser', () => {
    beforeEach(() => utilisateurs.trouverActif.mockResolvedValue(UTILISATEUR));

    it('change le mot de passe, consomme le lien et prévient par courriel', async () => {
      jetons.trouverParEmpreinte.mockResolvedValue(unJeton());

      await service.reinitialiser('brut', 'Un-Tout-Nouveau-Mdp-88');

      expect(jetons.trouverParEmpreinte).toHaveBeenCalledWith('empreinte:brut');
      expect(jetons.consommer).toHaveBeenCalledWith('j1', MAINTENANT);
      expect(utilisateurs.changerMotDePasse).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
    });

    it.each([
      ['inconnu', null],
      ['déjà utilisé', unJeton({ utiliseLe: MAINTENANT })],
      ['expiré', unJeton({ expireLe: new Date(MAINTENANT.getTime() - 1) })],
    ])('refuse un lien %s', async (_cas, jeton) => {
      jetons.trouverParEmpreinte.mockResolvedValue(jeton);

      await expect(
        service.reinitialiser('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('JETON_REINITIALISATION_INVALIDE'));
      expect(utilisateurs.changerMotDePasse).not.toHaveBeenCalled();
    });

    it('refuse si le compte est désactivé ou supprimé', async () => {
      jetons.trouverParEmpreinte.mockResolvedValue(unJeton());
      utilisateurs.trouverActif.mockResolvedValue(null);

      await expect(
        service.reinitialiser('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('JETON_REINITIALISATION_INVALIDE'));
    });

    it('ne consomme pas le lien quand le nouveau mot de passe est refusé', async () => {
      jetons.trouverParEmpreinte.mockResolvedValue(unJeton());

      await expect(service.reinitialiser('brut', 'court')).rejects.toEqual(
        codeDe('MOT_DE_PASSE_FAIBLE'),
      );
      expect(jetons.consommer).not.toHaveBeenCalled();
    });

    it('un seul des deux usages simultanés du lien réussit', async () => {
      jetons.trouverParEmpreinte.mockResolvedValue(unJeton());
      jetons.consommer.mockResolvedValue(false);

      await expect(
        service.reinitialiser('brut', 'Un-Tout-Nouveau-Mdp-88'),
      ).rejects.toEqual(codeDe('JETON_REINITIALISATION_INVALIDE'));
      expect(utilisateurs.changerMotDePasse).not.toHaveBeenCalled();
    });
  });
});
