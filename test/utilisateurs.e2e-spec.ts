import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GraphQLModule } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { formaterErreurGraphql } from './../src/commun/erreurs/formater-erreur-graphql';
import { ConfigurationAuthentification } from './../src/authentification/configuration-authentification';
import { GardeAuthentification } from './../src/authentification/garde-authentification';
import { JetonsService } from './../src/authentification/jetons.service';
import { GardeRoles } from './../src/commun/auth/garde-roles';
import { Role } from './../src/commun/auth/role.enum';
import { ProfesseursRepository } from './../src/professeurs/professeurs.repository';
import { UtilisateursResolver } from './../src/utilisateurs/utilisateurs.resolver';
import { UtilisateursService } from './../src/utilisateurs/utilisateurs.service';

interface ReponseGraphql {
  errors?: { extensions: { code: string } }[];
  data?: { creerUtilisateur: { courrielEnvoye: boolean } };
}

const MUTATION_CREATION = `
  mutation ($entree: CreerUtilisateurInput!) {
    creerUtilisateur(entree: $entree) {
      courrielEnvoye
      utilisateur { id email role actif }
    }
  }`;

const entreeValide = {
  email: '  Awa@Ecole.SN ',
  prenom: ' Awa ',
  nom: 'Ndiaye',
  role: 'PROFESSEUR',
};

describe('Utilisateurs (e2e GraphQL, service simulé)', () => {
  let app: INestApplication<App>;
  const professeurs = { trouverParUtilisateurId: jest.fn() };
  const service = {
    creer: jest.fn(),
    listerPour: jest.fn(),
    trouverPour: jest.fn(),
    modifier: jest.fn(),
    changerActivation: jest.fn(),
    supprimer: jest.fn(),
    reinitialiserMotDePasse: jest.fn(),
    trouverActif: jest.fn(),
  };

  let jeton: string | undefined;

  const demarrer = async (role?: Role) => {
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        JwtModule.register({}),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req, res }: { req: unknown; res: unknown }) => ({
            req,
            res,
          }),
          formatError: formaterErreurGraphql,
        }),
      ],
      providers: [
        UtilisateursResolver,
        GardeRoles,
        ConfigurationAuthentification,
        JetonsService,
        { provide: APP_GUARD, useClass: GardeAuthentification },
        { provide: UtilisateursService, useValue: service },
        { provide: ProfesseursRepository, useValue: professeurs },
      ],
    }).compile();
    app = module.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    jeton = undefined;
    if (role) {
      service.trouverActif.mockResolvedValue({
        id: 'acteur',
        role,
        actif: true,
        doitChangerMotDePasse: false,
        sessionsValidesDepuis: null,
      } as never);
      jeton = await module.get(JetonsService).signerAcces('acteur');
    }
  };

  const envoyer = async (
    query: string,
    variables: object,
  ): Promise<ReponseGraphql> => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (jeton) requete.set('Authorization', `Bearer ${jeton}`);
    const reponse = await requete.send({ query, variables });
    return reponse.body as ReponseGraphql;
  };

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
  });

  describe('sans connexion', () => {
    beforeEach(() => demarrer());

    it('refuse toute action', async () => {
      const reponse = await envoyer(MUTATION_CREATION, {
        entree: entreeValide,
      });
      expect(reponse.errors?.[0].extensions.code).toBe('NON_AUTHENTIFIE');
      expect(service.creer).not.toHaveBeenCalled();
    });
  });

  describe.each([Role.PROFESSEUR, Role.GESTIONNAIRE])(
    'connecté en tant que %s',
    (role) => {
      beforeEach(() => demarrer(role));

      it('refuse une action ADMIN', async () => {
        const reponse = await envoyer(MUTATION_CREATION, {
          entree: entreeValide,
        });
        expect(reponse.errors?.[0].extensions.code).toBe('INTERDIT');
        expect(service.creer).not.toHaveBeenCalled();
      });
    },
  );

  describe('connecté en tant qu’administrateur', () => {
    beforeEach(() => demarrer(Role.ADMIN));

    it('crée un utilisateur et normalise e-mail et prénom', async () => {
      service.creer.mockResolvedValue({
        courrielEnvoye: true,
        utilisateur: {
          id: 'u1',
          email: 'awa@ecole.sn',
          role: Role.PROFESSEUR,
          actif: true,
        },
      });

      const reponse = await envoyer(MUTATION_CREATION, {
        entree: entreeValide,
      });

      expect(reponse.errors).toBeUndefined();
      expect(reponse.data?.creerUtilisateur.courrielEnvoye).toBe(true);
      expect(service.creer).toHaveBeenCalledWith(
        expect.objectContaining({ email: 'awa@ecole.sn', prenom: 'Awa' }),
      );
    });

    it.each([
      ['e-mail invalide', { ...entreeValide, email: 'pas-un-email' }],
      ['prénom trop court', { ...entreeValide, prenom: 'A' }],
      ['rôle BORNE inexistant', { ...entreeValide, role: 'BORNE' }],
      [
        'taux horaire invalide',
        { ...entreeValide, professeur: { tauxHoraire: '-5' } },
      ],
    ])('rejette : %s', async (_cas, entree) => {
      const reponse = await envoyer(MUTATION_CREATION, { entree });

      expect(reponse.errors).toBeDefined();
      expect(service.creer).not.toHaveBeenCalled();
    });

    it('rejette une taille de page supérieure à 100', async () => {
      const reponse = await envoyer(
        'query ($filtre: FiltreUtilisateursInput) { utilisateurs(filtre: $filtre) { total } }',
        { filtre: { taillePage: 101 } },
      );

      expect(reponse.errors).toBeDefined();
      expect(service.listerPour).not.toHaveBeenCalled();
    });

    it("renvoie la fiche professeur d'un professeur et rien pour un gestionnaire", async () => {
      professeurs.trouverParUtilisateurId.mockResolvedValue({
        id: 'f1',
        telephone: '770001122',
      } as never);
      service.trouverPour.mockResolvedValueOnce({
        id: 'u1',
        role: Role.PROFESSEUR,
      } as never);
      service.trouverPour.mockResolvedValueOnce({
        id: 'u2',
        role: Role.GESTIONNAIRE,
      } as never);
      const requete = (id: string) =>
        `{ utilisateur(id: "${id}") { professeur { telephone } } }`;

      const prof = await envoyer(requete('u1'), {});
      const gestionnaire = await envoyer(requete('u2'), {});

      expect(prof.errors).toBeUndefined();
      expect(JSON.stringify(prof.data)).toContain('770001122');
      expect(JSON.stringify(gestionnaire.data)).toContain('null');
      expect(professeurs.trouverParUtilisateurId).toHaveBeenCalledTimes(1);
    });

    it('ne permet pas de lire le mot de passe haché', async () => {
      const reponse = await envoyer(
        '{ utilisateur(id: "u1") { motDePasseHache } }',
        {},
      );

      expect(reponse.errors).toBeDefined();
    });
  });
});
