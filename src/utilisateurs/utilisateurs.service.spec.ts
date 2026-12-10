import {
  ConflictException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { EntityManager } from 'typeorm';
import { Role } from '../commun/auth/role.enum';
import { ProfesseursRepository } from '../professeurs/professeurs.repository';
import { ServiceCourriel } from '../commun/courriel/service-courriel';
import { ServiceHachage } from '../commun/securite/service-hachage';
import { GestionnaireTransaction } from '../commun/base-de-donnees/gestionnaire-transaction';
import { CreerUtilisateurInput } from './dto/creer-utilisateur.input';
import { FiltreUtilisateursInput } from './dto/filtre-utilisateurs.input';
import { Utilisateur } from './entities/utilisateur.entity';
import { UtilisateursRepository } from './utilisateurs.repository';
import { UtilisateursService } from './utilisateurs.service';

const manager = {} as EntityManager;
const ACTEUR = 'acteur-1';

const unUtilisateur = (surcharge: Partial<Utilisateur> = {}): Utilisateur =>
  ({
    id: 'u1',
    email: 'awa@ecole.sn',
    prenom: 'Awa',
    nom: 'Ndiaye',
    role: Role.PROFESSEUR,
    actif: true,
    ...surcharge,
  }) as Utilisateur;

const uneEntree = (
  surcharge: Partial<CreerUtilisateurInput> = {},
): CreerUtilisateurInput => ({
  email: 'awa@ecole.sn',
  prenom: 'Awa',
  nom: 'Ndiaye',
  role: Role.GESTIONNAIRE,
  ...surcharge,
});

const codeErreur = (erreur: unknown) =>
  (erreur as { getResponse: () => { code: string } }).getResponse().code;

describe('UtilisateursService', () => {
  let utilisateurs: jest.Mocked<UtilisateursRepository>;
  let professeurs: jest.Mocked<ProfesseursRepository>;
  let hachage: jest.Mocked<ServiceHachage>;
  let courriel: jest.Mocked<ServiceCourriel>;
  let service: UtilisateursService;

  beforeEach(() => {
    utilisateurs = {
      creer: jest.fn(async (donnees) =>
        unUtilisateur({ ...donnees, id: 'nouveau' }),
      ),
      trouverParId: jest.fn(),
      trouverParEmail: jest.fn().mockResolvedValue(null),
      trouverParEmailAvecMotDePasse: jest.fn(),
      lister: jest.fn(),
      sauvegarder: jest.fn(async (utilisateur) => utilisateur),
      supprimerLogiquement: jest.fn(),
      mettreAJourMotDePasse: jest.fn(),
      verrouillerAdminsActifs: jest.fn(),
      invaliderSessions: jest.fn(),
    } as unknown as jest.Mocked<UtilisateursRepository>;
    professeurs = {
      creer: jest.fn(),
      trouverParUtilisateurId: jest.fn().mockResolvedValue(null),
      trouverParTelephone: jest.fn().mockResolvedValue(null),
      sauvegarder: jest.fn(async (fiche) => fiche),
      supprimerLogiquementParUtilisateurId: jest.fn(),
    } as unknown as jest.Mocked<ProfesseursRepository>;
    hachage = {
      genererMotDePasseTemporaire: jest.fn().mockReturnValue('Temporaire123'),
      hacher: jest.fn(async (texte: string) => `hache:${texte}`),
    } as unknown as jest.Mocked<ServiceHachage>;
    courriel = {
      envoyer: jest.fn().mockResolvedValue(undefined),
    } as unknown as jest.Mocked<ServiceCourriel>;
    const transaction = {
      executer: jest.fn((travail) => travail(manager)),
    } as unknown as GestionnaireTransaction;

    service = new UtilisateursService(
      utilisateurs,
      professeurs,
      hachage,
      courriel,
      transaction,
    );
  });

  describe('creer', () => {
    it('refuse un téléphone déjà utilisé par un professeur', async () => {
      professeurs.trouverParTelephone.mockResolvedValue({} as never);

      await expect(
        service.creer(
          uneEntree({
            role: Role.PROFESSEUR,
            professeur: { telephone: '770000000' },
          }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'TELEPHONE_DEJA_UTILISE' },
      });
      expect(utilisateurs.creer).not.toHaveBeenCalled();
    });

    it('traduit une violation concurrente sur le téléphone', async () => {
      utilisateurs.creer.mockRejectedValue({
        driverError: {
          code: '23505',
          constraint: 'UQ_professeurs_telephone_non_supprime',
        },
      });

      await expect(
        service.creer(
          uneEntree({
            role: Role.PROFESSEUR,
            professeur: { telephone: '770000000' },
          }),
        ),
      ).rejects.toMatchObject({
        response: { code: 'TELEPHONE_DEJA_UTILISE' },
      });
    });

    it("garde le compte et signale l'échec quand le courriel ne part pas", async () => {
      courriel.envoyer.mockRejectedValue(new Error('hors ligne'));

      const resultat = await service.creer(uneEntree({ role: Role.ADMIN }));

      expect(resultat.courrielEnvoye).toBe(false);
      expect(utilisateurs.creer).toHaveBeenCalled();
    });

    it.each([Role.ADMIN, Role.GESTIONNAIRE])(
      'cree un %s avec un mot de passe temporaire haché et à changer',
      async (role) => {
        const resultat = await service.creer(uneEntree({ role }));

        expect(resultat.courrielEnvoye).toBe(true);
        expect(courriel.envoyer).toHaveBeenCalledWith(
          expect.objectContaining({
            destinataire: 'awa@ecole.sn',
            texte: expect.stringContaining('Temporaire123') as string,
          }),
        );
        expect(utilisateurs.creer).toHaveBeenCalledWith(
          expect.objectContaining({
            role,
            motDePasseHache: 'hache:Temporaire123',
          }),
          manager,
        );
        expect(professeurs.creer).not.toHaveBeenCalled();
      },
    );

    it('cree la fiche professeur dans la même transaction', async () => {
      await service.creer(
        uneEntree({
          role: Role.PROFESSEUR,
          professeur: { telephone: '770000000' },
        }),
      );

      expect(professeurs.creer).toHaveBeenCalledWith(
        {
          utilisateurId: 'nouveau',
          telephone: '770000000',
        },
        manager,
      );
    });

    it('refuse une fiche professeur pour un autre rôle', async () => {
      const echec = service.creer(
        uneEntree({ role: Role.ADMIN, professeur: { telephone: '77' } }),
      );

      await expect(echec).rejects.toBeInstanceOf(ForbiddenException);
      await expect(echec).rejects.toMatchObject({
        response: { code: 'FICHE_PROFESSEUR_INTERDITE' },
      });
      expect(utilisateurs.creer).not.toHaveBeenCalled();
    });

    it('refuse un e-mail déjà utilisé', async () => {
      utilisateurs.trouverParEmail.mockResolvedValue(unUtilisateur());

      const echec = service.creer(uneEntree());

      await expect(echec).rejects.toBeInstanceOf(ConflictException);
      expect(utilisateurs.creer).not.toHaveBeenCalled();
    });

    it("traduit la violation de l'index unique en e-mail déjà utilisé", async () => {
      utilisateurs.creer.mockRejectedValue({ driverError: { code: '23505' } });

      await expect(service.creer(uneEntree())).rejects.toMatchObject({
        response: { code: 'EMAIL_DEJA_UTILISE' },
      });
    });

    it('ne laisse pas passer les autres erreurs', async () => {
      utilisateurs.creer.mockRejectedValue(new Error('panne'));

      await expect(service.creer(uneEntree())).rejects.toThrow('panne');
    });
  });

  describe('lister et trouver', () => {
    it('délègue la liste filtrée au dépôt', async () => {
      const filtre = Object.assign(new FiltreUtilisateursInput(), {
        role: Role.PROFESSEUR,
      });
      utilisateurs.lister.mockResolvedValue({
        elements: [unUtilisateur()],
        total: 1,
      });

      const page = await service.lister(filtre);

      expect(utilisateurs.lister).toHaveBeenCalledWith(filtre);
      expect(page.total).toBe(1);
    });

    it('limite un gestionnaire à la liste des professeurs', async () => {
      utilisateurs.lister.mockResolvedValue({ elements: [], total: 0 });
      const filtre = Object.assign(new FiltreUtilisateursInput(), {
        role: Role.ADMIN,
      });

      await service.listerPour(Role.GESTIONNAIRE, filtre);

      expect(utilisateurs.lister).toHaveBeenCalledWith(
        expect.objectContaining({ role: Role.PROFESSEUR }),
      );
    });

    it("laisse l'administrateur filtrer tous les rôles", async () => {
      utilisateurs.lister.mockResolvedValue({ elements: [], total: 0 });
      const filtre = Object.assign(new FiltreUtilisateursInput(), {
        role: Role.GESTIONNAIRE,
      });

      await service.listerPour(Role.ADMIN, filtre);

      expect(utilisateurs.lister).toHaveBeenCalledWith(
        expect.objectContaining({ role: Role.GESTIONNAIRE }),
      );
    });

    it('cache un compte non professeur à un gestionnaire', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.ADMIN }),
      );

      await expect(
        service.trouverPour(Role.GESTIONNAIRE, 'u1'),
      ).rejects.toBeInstanceOf(NotFoundException);
      await expect(
        service.trouverPour(Role.ADMIN, 'u1'),
      ).resolves.toMatchObject({ id: 'u1' });
    });

    it('montre un professeur à un gestionnaire', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.PROFESSEUR }),
      );

      await expect(
        service.trouverPour(Role.GESTIONNAIRE, 'u1'),
      ).resolves.toMatchObject({ id: 'u1' });
    });

    it('renvoie un utilisateur existant', async () => {
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur());

      await expect(service.trouver('u1')).resolves.toMatchObject({ id: 'u1' });
    });

    it('signale un utilisateur inconnu ou supprimé', async () => {
      utilisateurs.trouverParId.mockResolvedValue(null);

      await expect(service.trouver('x')).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });

    it("normalise l'e-mail pour la connexion", async () => {
      await service.trouverPourConnexion('  Awa@Ecole.SN ');

      expect(utilisateurs.trouverParEmailAvecMotDePasse).toHaveBeenCalledWith(
        'awa@ecole.sn',
      );
    });
  });

  describe('droits du gestionnaire', () => {
    it('crée un compte de professeur', async () => {
      await expect(
        service.creerPour(
          Role.GESTIONNAIRE,
          uneEntree({ role: Role.PROFESSEUR }),
        ),
      ).resolves.toBeDefined();
    });

    it.each([Role.ADMIN, Role.GESTIONNAIRE])(
      'ne crée pas de compte %s',
      async (role) => {
        await expect(
          service.creerPour(Role.GESTIONNAIRE, uneEntree({ role })),
        ).rejects.toMatchObject({ response: { code: 'INTERDIT' } });
        expect(utilisateurs.creer).not.toHaveBeenCalled();
      },
    );

    it("l'administrateur crée tous les rôles", async () => {
      await expect(
        service.creerPour(Role.ADMIN, uneEntree({ role: Role.ADMIN })),
      ).resolves.toBeDefined();
    });

    it('modifie un professeur sans changer son rôle', async () => {
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur());

      await expect(
        service.modifierPour(
          Role.GESTIONNAIRE,
          'u1',
          { prenom: 'Fatou' },
          ACTEUR,
        ),
      ).resolves.toMatchObject({ prenom: 'Fatou' });
      await expect(
        service.modifierPour(
          Role.GESTIONNAIRE,
          'u1',
          { role: Role.ADMIN },
          ACTEUR,
        ),
      ).rejects.toMatchObject({ response: { code: 'INTERDIT' } });
    });

    it('ne voit ni ne modifie un compte qui n’est pas un professeur', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.ADMIN }),
      );

      await expect(
        service.modifierPour(Role.GESTIONNAIRE, 'u1', { prenom: 'X' }, ACTEUR),
      ).rejects.toMatchObject({
        response: { code: 'UTILISATEUR_INTROUVABLE' },
      });
      expect(utilisateurs.sauvegarder).not.toHaveBeenCalled();
    });
  });

  describe('fiche professeur', () => {
    beforeEach(() =>
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur()),
    );

    it('met à jour le téléphone', async () => {
      const fiche = { id: 'f1', telephone: '770000001' };
      professeurs.trouverParUtilisateurId.mockResolvedValue(fiche as never);

      await service.modifier(
        'u1',
        { professeur: { telephone: '770000002' } },
        ACTEUR,
      );

      expect(professeurs.sauvegarder).toHaveBeenCalledWith(
        expect.objectContaining({
          telephone: '770000002',
        }),
        manager,
      );
    });

    it('refuse un téléphone déjà pris par un autre professeur', async () => {
      professeurs.trouverParUtilisateurId.mockResolvedValue({
        id: 'f1',
        telephone: null,
      } as never);
      professeurs.trouverParTelephone.mockResolvedValue({ id: 'f2' } as never);

      await expect(
        service.modifier(
          'u1',
          { professeur: { telephone: '770000002' } },
          ACTEUR,
        ),
      ).rejects.toMatchObject({ response: { code: 'TELEPHONE_DEJA_UTILISE' } });
    });

    it('crée la fiche si elle manque', async () => {
      professeurs.trouverParUtilisateurId.mockResolvedValue(null);
      professeurs.creer.mockResolvedValue({
        id: 'f1',
        telephone: null,
      } as never);

      await service.modifier(
        'u1',
        { professeur: { telephone: '770000009' } },
        ACTEUR,
      );

      expect(professeurs.creer).toHaveBeenCalled();
      expect(professeurs.sauvegarder).toHaveBeenCalled();
    });

    it('refuse une fiche pour un compte qui n’est pas professeur', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.GESTIONNAIRE }),
      );

      await expect(
        service.modifier(
          'u1',
          { professeur: { telephone: '770000009' } },
          ACTEUR,
        ),
      ).rejects.toMatchObject({
        response: { code: 'FICHE_PROFESSEUR_INTERDITE' },
      });
    });
  });

  describe('modifier', () => {
    beforeEach(() =>
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur()),
    );

    it('applique uniquement les champs fournis', async () => {
      const modifie = await service.modifier('u1', { prenom: 'Fatou' }, ACTEUR);

      expect(modifie).toMatchObject({
        prenom: 'Fatou',
        nom: 'Ndiaye',
        email: 'awa@ecole.sn',
      });
    });

    it('refuse un e-mail pris par un autre compte', async () => {
      utilisateurs.trouverParEmail.mockResolvedValue(
        unUtilisateur({ id: 'autre' }),
      );

      await expect(
        service.modifier('u1', { email: 'pris@ecole.sn' }, ACTEUR),
      ).rejects.toMatchObject({
        response: { code: 'EMAIL_DEJA_UTILISE' },
      });
    });

    it('accepte de garder son propre e-mail', async () => {
      await expect(
        service.modifier('u1', { email: 'awa@ecole.sn' }, ACTEUR),
      ).resolves.toBeDefined();
      expect(utilisateurs.trouverParEmail).not.toHaveBeenCalled();
    });

    it('crée la fiche professeur quand le rôle devient PROFESSEUR', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.GESTIONNAIRE }),
      );

      await service.modifier('u1', { role: Role.PROFESSEUR }, ACTEUR);

      expect(professeurs.creer).toHaveBeenCalledWith(
        { utilisateurId: 'u1' },
        manager,
      );
    });

    it('refuse de retirer le rôle du dernier administrateur actif', async () => {
      const admin = unUtilisateur({ role: Role.ADMIN });
      utilisateurs.trouverParId.mockResolvedValue(admin);
      utilisateurs.verrouillerAdminsActifs.mockResolvedValue([admin]);

      await expect(
        service.modifier('u1', { role: Role.GESTIONNAIRE }, ACTEUR),
      ).rejects.toMatchObject({
        response: { code: 'DERNIER_ADMIN' },
      });
    });
  });

  describe('changerActivation', () => {
    it('désactive puis réactive un compte', async () => {
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur());

      expect((await service.changerActivation('u1', false, ACTEUR)).actif).toBe(
        false,
      );
      expect((await service.changerActivation('u1', true, ACTEUR)).actif).toBe(
        true,
      );
    });

    it('refuse à un administrateur de se désactiver lui-même', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ id: ACTEUR, role: Role.ADMIN }),
      );

      await expect(
        service.changerActivation(ACTEUR, false, ACTEUR),
      ).rejects.toMatchObject({
        response: { code: 'ACTION_SUR_SOI_INTERDITE' },
      });
    });

    it('refuse de désactiver le dernier administrateur actif', async () => {
      const admin = unUtilisateur({ role: Role.ADMIN });
      utilisateurs.trouverParId.mockResolvedValue(admin);
      utilisateurs.verrouillerAdminsActifs.mockResolvedValue([admin]);

      await expect(
        service.changerActivation('u1', false, ACTEUR),
      ).rejects.toMatchObject({
        response: { code: 'DERNIER_ADMIN' },
      });
    });

    it("autorise de désactiver un administrateur s'il en reste un autre", async () => {
      const admin = unUtilisateur({ role: Role.ADMIN });
      utilisateurs.trouverParId.mockResolvedValue(admin);
      utilisateurs.verrouillerAdminsActifs.mockResolvedValue([
        admin,
        unUtilisateur({ id: 'a2' }),
      ]);

      await expect(
        service.changerActivation('u1', false, ACTEUR),
      ).resolves.toMatchObject({ actif: false });
    });

    it('réactiver ne contrôle pas le dernier administrateur', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ role: Role.ADMIN, actif: false }),
      );

      await service.changerActivation('u1', true, ACTEUR);

      expect(utilisateurs.verrouillerAdminsActifs).not.toHaveBeenCalled();
    });
  });

  describe('supprimer', () => {
    it('supprime logiquement le compte et sa fiche professeur', async () => {
      const professeur = unUtilisateur();
      utilisateurs.trouverParId.mockResolvedValue(professeur);

      const supprime = await service.supprimer('u1', ACTEUR);

      expect(supprime.actif).toBe(false);
      expect(
        professeurs.supprimerLogiquementParUtilisateurId,
      ).toHaveBeenCalledWith('u1', manager);
      expect(utilisateurs.supprimerLogiquement).toHaveBeenCalledWith(
        professeur,
        manager,
      );
    });

    it('refuse de supprimer son propre compte', async () => {
      utilisateurs.trouverParId.mockResolvedValue(
        unUtilisateur({ id: ACTEUR }),
      );

      await expect(service.supprimer(ACTEUR, ACTEUR)).rejects.toBeInstanceOf(
        ForbiddenException,
      );
      expect(utilisateurs.supprimerLogiquement).not.toHaveBeenCalled();
    });

    it('refuse de supprimer le dernier administrateur actif', async () => {
      const admin = unUtilisateur({ role: Role.ADMIN });
      utilisateurs.trouverParId.mockResolvedValue(admin);
      utilisateurs.verrouillerAdminsActifs.mockResolvedValue([admin]);

      await expect(service.supprimer('u1', ACTEUR)).rejects.toMatchObject({
        response: { code: 'DERNIER_ADMIN' },
      });
    });

    it('signale un compte inconnu', async () => {
      utilisateurs.trouverParId.mockResolvedValue(null);

      await expect(service.supprimer('x', ACTEUR)).rejects.toBeInstanceOf(
        NotFoundException,
      );
    });
  });

  describe('mots de passe', () => {
    it('réinitialise avec un nouveau mot de passe temporaire à changer', async () => {
      utilisateurs.trouverParId.mockResolvedValue(unUtilisateur());

      const resultat = await service.reinitialiserMotDePasse('u1');

      expect(resultat.courrielEnvoye).toBe(true);
      expect(utilisateurs.mettreAJourMotDePasse).toHaveBeenCalledWith(
        'u1',
        'hache:Temporaire123',
        true,
      );
    });

    it("enregistre le mot de passe choisi et lève l'obligation de le changer", async () => {
      await service.changerMotDePasse('u1', 'MonNouveauSecret');

      expect(utilisateurs.mettreAJourMotDePasse).toHaveBeenCalledWith(
        'u1',
        'hache:MonNouveauSecret',
        false,
      );
    });
  });

  it('expose un code stable dans les erreurs', async () => {
    utilisateurs.trouverParId.mockResolvedValue(null);

    const erreur = await service.trouver('x').catch((e) => e);

    expect(codeErreur(erreur)).toBe('UTILISATEUR_INTROUVABLE');
  });
});
