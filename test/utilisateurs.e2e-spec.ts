import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { GraphQLModule } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { formaterErreurGraphql } from './../src/commun/erreurs/formater-erreur-graphql';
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
    lister: jest.fn(),
    trouver: jest.fn(),
    modifier: jest.fn(),
    changerActivation: jest.fn(),
    supprimer: jest.fn(),
    reinitialiserMotDePasse: jest.fn(),
  };

  const demarrer = async (environnement: Record<string, string>) => {
    Object.assign(process.env, environnement);
    const module = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          context: ({ req }: { req: unknown }) => ({ req }),
          formatError: formaterErreurGraphql,
        }),
      ],
      providers: [
        UtilisateursResolver,
        GardeRoles,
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
  };

  const envoyer = async (
    query: string,
    variables: object,
  ): Promise<ReponseGraphql> => {
    const reponse = await request(app.getHttpServer())
      .post('/graphql')
      .send({ query, variables });
    return reponse.body as ReponseGraphql;
  };

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
    delete process.env.AUTH_DISABLED;
  });

  describe('sans authentification en production', () => {
    beforeEach(() =>
      demarrer({ AUTH_DISABLED: 'true', NODE_ENV: 'production' }),
    );

    it('refuse toute action ADMIN', async () => {
      const reponse = await envoyer(MUTATION_CREATION, {
        entree: entreeValide,
      });
      expect(reponse.errors?.[0].extensions.code).toBe('NON_AUTHENTIFIE');
      expect(service.creer).not.toHaveBeenCalled();
    });
  });

  describe('avec administrateur simulé (développement)', () => {
    beforeEach(() =>
      demarrer({ AUTH_DISABLED: 'true', NODE_ENV: 'development' }),
    );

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
      expect(service.lister).not.toHaveBeenCalled();
    });

    it("renvoie la fiche professeur d'un professeur et rien pour un gestionnaire", async () => {
      professeurs.trouverParUtilisateurId.mockResolvedValue({
        id: 'f1',
        telephone: '770001122',
      } as never);
      service.trouver.mockResolvedValueOnce({
        id: 'u1',
        role: Role.PROFESSEUR,
      } as never);
      service.trouver.mockResolvedValueOnce({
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
