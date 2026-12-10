import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { Horloge } from '../commun/temps/horloge';
import { Utilisateur } from '../utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { AuthentificationService } from './authentification.service';
import { ConfigurationAuthentification } from './configuration-authentification';
import { Session } from './entities/session.entity';
import { JetonsService } from './jetons.service';
import { SessionsRepository } from './sessions.repository';

const MAINTENANT = new Date('2026-12-10T10:00:00Z');
const CONTEXTE = { ip: '1.2.3.4', agentUtilisateur: 'test' };

const unUtilisateur = (surcharge: Partial<Utilisateur> = {}): Utilisateur =>
  ({
    id: 'u1',
    email: 'awa.diop@ecole.sn',
    prenom: 'Awa',
    nom: 'Diop',
    actif: true,
    doitChangerMotDePasse: false,
    motDePasseHache: 'hache:Secret-Solide-2026',
    echecsConnexion: 0,
    verrouilleJusqua: null,
    sessionsValidesDepuis: null,
    ...surcharge,
  }) as Utilisateur;

const uneSession = (surcharge: Partial<Session> = {}): Session =>
  ({
    id: 's1',
    utilisateurId: 'u1',
    famille: 'f1',
    empreinteJeton: 'empreinte:jeton',
    expireLe: new Date(MAINTENANT.getTime() + 3600_000),
    utiliseLe: null,
    revoqueLe: null,
    creeLe: new Date(MAINTENANT.getTime() - 60_000),
    ...surcharge,
  }) as Session;

const codeDe = (code: string) =>
  expect.objectContaining({ response: expect.objectContaining({ code }) });

describe('AuthentificationService', () => {
  let service: AuthentificationService;
  let utilisateurs: jest.Mocked<UtilisateursService>;
  let sessions: jest.Mocked<SessionsRepository>;
  let hachage: jest.Mocked<ServiceHachage>;
  let courriel: jest.Mocked<ServiceCourriel>;

  beforeEach(() => {
    utilisateurs = {
      trouverPourConnexion: jest.fn(),
      trouverPourConnexionParId: jest.fn(),
      trouverActif: jest.fn(),
      trouver: jest.fn(),
      enregistrerEchecConnexion: jest.fn(),
      verrouillerConnexion: jest.fn(),
      enregistrerConnexionReussie: jest.fn(),
      remplacerMotDePasseHache: jest.fn(),
      changerMotDePasse: jest.fn(),
      modifier: jest.fn(async (_id, champs) => unUtilisateur(champs)),
    } as unknown as jest.Mocked<UtilisateursService>;
    sessions = {
      creer: jest.fn(),
      trouverParEmpreinte: jest.fn(),
      marquerUtilisee: jest.fn(),
      revoquerFamille: jest.fn(),
    } as unknown as jest.Mocked<SessionsRepository>;
    hachage = {
      hacher: jest.fn(async (mdp: string) => `hache:${mdp}`),
      verifier: jest.fn(
        async (mdp: string, hache: string) => hache === `hache:${mdp}`,
      ),
      doitEtreRehache: jest.fn().mockReturnValue(false),
      empreinte: jest.fn((valeur: string) => `empreinte:${valeur}`),
      genererJeton: jest.fn().mockReturnValue('jeton'),
    } as unknown as jest.Mocked<ServiceHachage>;
    courriel = {
      envoyer: jest.fn(),
    } as unknown as jest.Mocked<ServiceCourriel>;
    const jetons = {
      signerAcces: jest.fn().mockResolvedValue('jwt'),
    } as unknown as JetonsService;
    const horloge = { maintenant: () => MAINTENANT } as Horloge;

    service = new AuthentificationService(
      utilisateurs,
      sessions,
      jetons,
      hachage,
      courriel,
      horloge,
      new ConfigurationAuthentification(),
    );
  });

  describe('connexion', () => {
    it('ouvre une session avec les bons identifiants', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(unUtilisateur());

      const session = await service.connexion(
        'awa.diop@ecole.sn',
        'Secret-Solide-2026',
        CONTEXTE,
      );

      expect(session).toMatchObject({
        accessToken: 'jwt',
        jetonRafraichissement: 'jeton',
        expireDans: 900,
      });
      expect(sessions.creer).toHaveBeenCalledWith(
        expect.objectContaining({
          utilisateurId: 'u1',
          empreinteJeton: 'empreinte:jeton',
          ip: '1.2.3.4',
        }),
      );
      expect(utilisateurs.enregistrerConnexionReussie).toHaveBeenCalledWith(
        'u1',
      );
    });

    it('refuse un mauvais mot de passe et compte l’échec', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(unUtilisateur());
      utilisateurs.enregistrerEchecConnexion.mockResolvedValue(1);

      await expect(
        service.connexion('awa.diop@ecole.sn', 'faux', CONTEXTE),
      ).rejects.toEqual(codeDe('IDENTIFIANTS_INVALIDES'));
      expect(utilisateurs.enregistrerEchecConnexion).toHaveBeenCalledWith('u1');
      expect(utilisateurs.verrouillerConnexion).not.toHaveBeenCalled();
      expect(sessions.creer).not.toHaveBeenCalled();
    });

    it('renvoie la même erreur pour un compte inconnu et calcule quand même un hachage', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(null);

      await expect(
        service.connexion('inconnu@ecole.sn', 'nimporte', CONTEXTE),
      ).rejects.toEqual(codeDe('IDENTIFIANTS_INVALIDES'));
      expect(hachage.verifier).toHaveBeenCalledTimes(1);
      expect(utilisateurs.enregistrerEchecConnexion).not.toHaveBeenCalled();
    });

    it('refuse un compte désactivé même avec le bon mot de passe', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(
        unUtilisateur({ actif: false }),
      );

      await expect(
        service.connexion('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXTE),
      ).rejects.toEqual(codeDe('IDENTIFIANTS_INVALIDES'));
      expect(sessions.creer).not.toHaveBeenCalled();
    });

    it('verrouille le compte au cinquième échec', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(unUtilisateur());
      utilisateurs.enregistrerEchecConnexion.mockResolvedValue(5);

      await expect(
        service.connexion('awa.diop@ecole.sn', 'faux', CONTEXTE),
      ).rejects.toEqual(codeDe('IDENTIFIANTS_INVALIDES'));

      expect(utilisateurs.verrouillerConnexion).toHaveBeenCalledWith(
        'u1',
        new Date(MAINTENANT.getTime() + 15 * 60_000),
      );
    });

    it('refuse un compte verrouillé même avec le bon mot de passe, sans message distinct', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(
        unUtilisateur({
          verrouilleJusqua: new Date(MAINTENANT.getTime() + 60_000),
        }),
      );

      await expect(
        service.connexion('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXTE),
      ).rejects.toEqual(codeDe('IDENTIFIANTS_INVALIDES'));
      expect(utilisateurs.enregistrerEchecConnexion).not.toHaveBeenCalled();
    });

    it('accepte à nouveau le compte une fois le verrouillage expiré', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(
        unUtilisateur({
          verrouilleJusqua: new Date(MAINTENANT.getTime() - 1000),
        }),
      );

      await expect(
        service.connexion('awa.diop@ecole.sn', 'Secret-Solide-2026', CONTEXTE),
      ).resolves.toBeDefined();
    });

    it('ré-hache un mot de passe stocké avec d’anciens paramètres', async () => {
      utilisateurs.trouverPourConnexion.mockResolvedValue(unUtilisateur());
      hachage.doitEtreRehache.mockReturnValue(true);

      await service.connexion(
        'awa.diop@ecole.sn',
        'Secret-Solide-2026',
        CONTEXTE,
      );

      expect(utilisateurs.remplacerMotDePasseHache).toHaveBeenCalledWith(
        'u1',
        'hache:Secret-Solide-2026',
      );
    });
  });

  describe('rafraichir', () => {
    beforeEach(() => {
      utilisateurs.trouverActif.mockResolvedValue(unUtilisateur());
      sessions.marquerUtilisee.mockResolvedValue(true);
    });

    it('échange le jeton contre un nouveau de la même famille (rotation)', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(uneSession());

      const resultat = await service.rafraichir('ancien', CONTEXTE);

      expect(sessions.marquerUtilisee).toHaveBeenCalledWith('s1', MAINTENANT);
      expect(sessions.creer).toHaveBeenCalledWith(
        expect.objectContaining({ famille: 'f1' }),
      );
      expect(resultat.accessToken).toBe('jwt');
    });

    it.each([[undefined], ['inconnu']])(
      'refuse un jeton absent ou inconnu (%s)',
      async (jeton) => {
        sessions.trouverParEmpreinte.mockResolvedValue(null);

        await expect(service.rafraichir(jeton, CONTEXTE)).rejects.toEqual(
          codeDe('SESSION_INVALIDE'),
        );
      },
    );

    it('refuse un jeton expiré ou révoqué', async () => {
      sessions.trouverParEmpreinte.mockResolvedValueOnce(
        uneSession({ expireLe: new Date(MAINTENANT.getTime() - 1) }),
      );
      sessions.trouverParEmpreinte.mockResolvedValueOnce(
        uneSession({ revoqueLe: MAINTENANT }),
      );

      await expect(service.rafraichir('a', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
      await expect(service.rafraichir('b', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
      expect(sessions.creer).not.toHaveBeenCalled();
    });

    it('révoque toute la famille quand un jeton déjà utilisé est rejoué (vol)', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(
        uneSession({ utiliseLe: new Date(MAINTENANT.getTime() - 1000) }),
      );

      await expect(service.rafraichir('vole', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
      expect(sessions.revoquerFamille).toHaveBeenCalledWith('f1', MAINTENANT);
      expect(sessions.creer).not.toHaveBeenCalled();
    });

    it('traite deux échanges simultanés comme un rejeu : un seul gagne', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(uneSession());
      sessions.marquerUtilisee.mockResolvedValue(false);

      await expect(service.rafraichir('x', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
      expect(sessions.revoquerFamille).toHaveBeenCalled();
    });

    it('refuse si le compte est désactivé ou supprimé', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(uneSession());
      utilisateurs.trouverActif.mockResolvedValue(null);

      await expect(service.rafraichir('x', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
      expect(sessions.revoquerFamille).toHaveBeenCalled();
    });

    it('refuse une session ouverte avant la coupure des sessions du compte', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(uneSession());
      utilisateurs.trouverActif.mockResolvedValue(
        unUtilisateur({ sessionsValidesDepuis: MAINTENANT }),
      );

      await expect(service.rafraichir('x', CONTEXTE)).rejects.toEqual(
        codeDe('SESSION_INVALIDE'),
      );
    });
  });

  describe('deconnecter', () => {
    it('révoque la famille du jeton', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(uneSession());

      await service.deconnecter('jeton');

      expect(sessions.revoquerFamille).toHaveBeenCalledWith('f1', MAINTENANT);
    });

    it('ne fait rien sans jeton ni pour un jeton inconnu', async () => {
      sessions.trouverParEmpreinte.mockResolvedValue(null);

      await service.deconnecter(undefined);
      await service.deconnecter('inconnu');

      expect(sessions.revoquerFamille).not.toHaveBeenCalled();
    });
  });

  describe('modifierMonProfil', () => {
    beforeEach(() =>
      utilisateurs.trouverPourConnexionParId.mockResolvedValue(unUtilisateur()),
    );

    it('change le prénom et le nom sans mot de passe', async () => {
      const resultat = await service.modifierMonProfil('u1', {
        prenom: 'Fatou',
        nom: 'Sow',
      });

      expect(utilisateurs.modifier).toHaveBeenCalledWith(
        'u1',
        { prenom: 'Fatou', nom: 'Sow' },
        'u1',
      );
      expect(resultat.prenom).toBe('Fatou');
      expect(courriel.envoyer).not.toHaveBeenCalled();
    });

    it("exige le mot de passe actuel pour changer d'e-mail", async () => {
      await expect(
        service.modifierMonProfil('u1', { email: 'nouveau@ecole.sn' }),
      ).rejects.toEqual(codeDe('ANCIEN_MOT_DE_PASSE_INCORRECT'));
      await expect(
        service.modifierMonProfil('u1', {
          email: 'nouveau@ecole.sn',
          motDePasseActuel: 'faux',
        }),
      ).rejects.toEqual(codeDe('ANCIEN_MOT_DE_PASSE_INCORRECT'));
      expect(utilisateurs.modifier).not.toHaveBeenCalled();
    });

    it("change d'e-mail avec le bon mot de passe et prévient l'ancienne adresse", async () => {
      await service.modifierMonProfil('u1', {
        email: 'nouveau@ecole.sn',
        motDePasseActuel: 'Secret-Solide-2026',
      });

      expect(utilisateurs.modifier).toHaveBeenCalledWith(
        'u1',
        { email: 'nouveau@ecole.sn' },
        'u1',
      );
      expect(courriel.envoyer).toHaveBeenCalledWith(
        expect.objectContaining({ destinataire: 'awa.diop@ecole.sn' }),
      );
    });

    it("n'exige rien quand l'e-mail reste le même", async () => {
      await expect(
        service.modifierMonProfil('u1', { email: 'awa.diop@ecole.sn' }),
      ).resolves.toBeDefined();
      expect(courriel.envoyer).not.toHaveBeenCalled();
    });
  });

  describe('changerMotDePasse', () => {
    beforeEach(() => {
      utilisateurs.trouverPourConnexionParId.mockResolvedValue(unUtilisateur());
      utilisateurs.trouver.mockResolvedValue(unUtilisateur());
    });

    it('change le mot de passe, notifie par courriel et ouvre une nouvelle session', async () => {
      const resultat = await service.changerMotDePasse(
        'u1',
        'Secret-Solide-2026',
        'Un-Tout-Nouveau-Mdp-88',
        CONTEXTE,
      );

      expect(utilisateurs.changerMotDePasse).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
      expect(courriel.envoyer).toHaveBeenCalledWith(
        expect.objectContaining({ destinataire: 'awa.diop@ecole.sn' }),
      );
      expect(resultat.jetonRafraichissement).toBe('jeton');
    });

    it('n’exige pas l’ancien mot de passe au premier changement obligatoire', async () => {
      utilisateurs.trouverPourConnexionParId.mockResolvedValue(
        unUtilisateur({ doitChangerMotDePasse: true }),
      );

      await service.changerMotDePasse(
        'u1',
        undefined,
        'Un-Tout-Nouveau-Mdp-88',
        CONTEXTE,
      );

      expect(utilisateurs.changerMotDePasse).toHaveBeenCalledWith(
        'u1',
        'Un-Tout-Nouveau-Mdp-88',
      );
    });

    it('exige l’ancien mot de passe hors premier changement', async () => {
      await expect(
        service.changerMotDePasse(
          'u1',
          null,
          'Un-Tout-Nouveau-Mdp-88',
          CONTEXTE,
        ),
      ).rejects.toEqual(codeDe('ANCIEN_MOT_DE_PASSE_INCORRECT'));
    });

    it('refuse un ancien mot de passe incorrect', async () => {
      await expect(
        service.changerMotDePasse(
          'u1',
          'faux',
          'Un-Tout-Nouveau-Mdp-88',
          CONTEXTE,
        ),
      ).rejects.toEqual(codeDe('ANCIEN_MOT_DE_PASSE_INCORRECT'));
      expect(utilisateurs.changerMotDePasse).not.toHaveBeenCalled();
    });

    it('refuse un nouveau mot de passe faible ou identique à l’ancien', async () => {
      await expect(
        service.changerMotDePasse(
          'u1',
          'Secret-Solide-2026',
          'court',
          CONTEXTE,
        ),
      ).rejects.toEqual(codeDe('MOT_DE_PASSE_FAIBLE'));
      await expect(
        service.changerMotDePasse(
          'u1',
          'Secret-Solide-2026',
          'Secret-Solide-2026',
          CONTEXTE,
        ),
      ).rejects.toEqual(codeDe('MOT_DE_PASSE_FAIBLE'));
      expect(utilisateurs.changerMotDePasse).not.toHaveBeenCalled();
    });

    it('réussit même si le courriel de notification échoue', async () => {
      courriel.envoyer.mockRejectedValue(new Error('indisponible'));

      await expect(
        service.changerMotDePasse(
          'u1',
          'Secret-Solide-2026',
          'Un-Tout-Nouveau-Mdp-88',
          CONTEXTE,
        ),
      ).resolves.toBeDefined();
    });
  });
});
