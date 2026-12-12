import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { JwtModule } from '@nestjs/jwt';
import { GraphQLModule } from '@nestjs/graphql';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { formatGraphqlError } from './../src/commun/erreurs/formater-erreur-graphql';
import { AuthenticationConfiguration } from './../src/authentification/configuration-authentification';
import { AuthenticationGuard } from './../src/authentification/garde-authentification';
import { TokensService } from './../src/authentification/jetons.service';
import { RolesGuard } from './../src/commun/auth/garde-roles';
import { Role } from './../src/commun/auth/role.enum';
import { TeachersRepository } from './../src/professeurs/professeurs.repository';
import { UsersResolver } from './../src/utilisateurs/utilisateurs.resolver';
import { UsersService } from './../src/utilisateurs/utilisateurs.service';

interface GraphqlResponse {
  errors?: { extensions: { code: string } }[];
  data?: { createUser: { emailSent: boolean } };
}

const MUTATION_CREATION = `
  mutation ($input: CreateUserInput!) {
    createUser(input: $input) {
      emailSent
      user { id email role active }
    }
  }`;

const validInput = {
  email: '  Awa@Ecole.SN ',
  firstName: ' Awa ',
  lastName: 'Ndiaye',
  role: 'TEACHER',
};

describe('Utilisateurs (e2e GraphQL, service simulé)', () => {
  let app: INestApplication<App>;
  const teachers = {
    findByUserId: jest.fn(),
    findByUserIds: jest.fn(),
  };
  const service = {
    createFor: jest.fn(),
    listFor: jest.fn(),
    findFor: jest.fn(),
    update: jest.fn(),
    changeActivation: jest.fn(),
    delete: jest.fn(),
    resetPassword: jest.fn(),
    findActive: jest.fn(),
  };

  let token: string | undefined;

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
          formatError: formatGraphqlError,
        }),
      ],
      providers: [
        UsersResolver,
        RolesGuard,
        AuthenticationConfiguration,
        TokensService,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: UsersService, useValue: service },
        { provide: TeachersRepository, useValue: teachers },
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

    token = undefined;
    if (role) {
      service.findActive.mockResolvedValue({
        id: 'actor',
        role,
        active: true,
        mustChangePassword: false,
        sessionsValidSince: null,
      } as never);
      token = await module.get(TokensService).signAccess('actor');
    }
  };

  const send = async (
    query: string,
    variables: object,
  ): Promise<GraphqlResponse> => {
    const requete = request(app.getHttpServer()).post('/graphql');
    if (token) requete.set('Authorization', `Bearer ${token}`);
    const response = await requete.send({ query, variables });
    return response.body as GraphqlResponse;
  };

  afterEach(async () => {
    await app.close();
    jest.resetAllMocks();
  });

  describe('sans connexion', () => {
    beforeEach(() => demarrer());

    it('refuse toute action', async () => {
      const response = await send(MUTATION_CREATION, {
        input: validInput,
      });
      expect(response.errors?.[0].extensions.code).toBe('NOT_AUTHENTICATED');
      expect(service.createFor).not.toHaveBeenCalled();
    });
  });

  describe('connecté en tant que TEACHER', () => {
    beforeEach(() => demarrer(Role.TEACHER));

    it('lit sa propre fiche professeur', async () => {
      teachers.findByUserId.mockResolvedValue({
        id: 'f1',
        phone: '770001122',
      } as never);

      const response = await send('{ myTeacherProfile { phone } }', {});

      expect(response.errors).toBeUndefined();
      expect(JSON.stringify(response.data)).toContain('770001122');
    });

    it('ne liste pas les comptes', async () => {
      const response = await send('{ users { total } }', {});

      expect(response.errors?.[0].extensions.code).toBe('FORBIDDEN');
    });

    it('ne gère aucun compte', async () => {
      const response = await send(MUTATION_CREATION, {
        input: validInput,
      });
      expect(response.errors?.[0].extensions.code).toBe('FORBIDDEN');
      expect(service.createFor).not.toHaveBeenCalled();
    });
  });

  describe('connecté en tant que MANAGER', () => {
    beforeEach(() => demarrer(Role.MANAGER));

    it('peut créer un compte : le service limite aux professeurs', async () => {
      service.createFor.mockResolvedValue({
        emailSent: true,
        user: {
          id: 'u1',
          email: 'awa@ecole.sn',
          role: Role.TEACHER,
          active: true,
        },
      });

      const response = await send(MUTATION_CREATION, {
        input: validInput,
      });

      expect(response.errors).toBeUndefined();
      expect(service.createFor).toHaveBeenCalledWith(
        Role.MANAGER,
        expect.objectContaining({ role: Role.TEACHER }),
      );
    });

    it('ne peut ni supprimer ni désactiver un compte', async () => {
      const suppression = await send(
        'mutation { deleteUser(id: "u1") { id } }',
        {},
      );
      const activation = await send(
        'mutation { changeUserActivation(id: "u1", active: false) { id } }',
        {},
      );

      expect(suppression.errors?.[0].extensions.code).toBe('FORBIDDEN');
      expect(activation.errors?.[0].extensions.code).toBe('FORBIDDEN');
      expect(service.delete).not.toHaveBeenCalled();
    });
  });

  describe('connecté en tant qu’administrateur', () => {
    beforeEach(() => demarrer(Role.ADMIN));

    it('crée un utilisateur et normalise e-mail et prénom', async () => {
      service.createFor.mockResolvedValue({
        emailSent: true,
        user: {
          id: 'u1',
          email: 'awa@ecole.sn',
          role: Role.TEACHER,
          active: true,
        },
      });

      const response = await send(MUTATION_CREATION, {
        input: validInput,
      });

      expect(response.errors).toBeUndefined();
      expect(response.data?.createUser.emailSent).toBe(true);
      expect(service.createFor).toHaveBeenCalledWith(
        Role.ADMIN,
        expect.objectContaining({ email: 'awa@ecole.sn', firstName: 'Awa' }),
      );
    });

    it.each([
      ['e-mail invalide', { ...validInput, email: 'pas-un-email' }],
      ['prénom trop court', { ...validInput, firstName: 'A' }],
      ['rôle BORNE inexistant', { ...validInput, role: 'BORNE' }],
      ['téléphone invalide', { ...validInput, teacher: { phone: 'abc' } }],
    ])('rejette : %s', async (_cas, input) => {
      const response = await send(MUTATION_CREATION, { input });

      expect(response.errors).toBeDefined();
      expect(service.createFor).not.toHaveBeenCalled();
    });

    it('rejette une taille de page supérieure à 100', async () => {
      const response = await send(
        'query ($filter: UserFilterInput) { users(filter: $filter) { total } }',
        { filter: { pageSize: 101 } },
      );

      expect(response.errors).toBeDefined();
      expect(service.listFor).not.toHaveBeenCalled();
    });

    it("renvoie la fiche professeur d'un professeur et rien pour un gestionnaire", async () => {
      teachers.findByUserIds.mockResolvedValue([
        { id: 'f1', userId: 'u1', phone: '770001122' },
      ] as never);
      service.findFor.mockResolvedValueOnce({
        id: 'u1',
        role: Role.TEACHER,
      } as never);
      service.findFor.mockResolvedValueOnce({
        id: 'u2',
        role: Role.MANAGER,
      } as never);
      const requete = (id: string) =>
        `{ user(id: "${id}") { teacher { phone } } }`;

      const prof = await send(requete('u1'), {});
      const gestionnaire = await send(requete('u2'), {});

      expect(prof.errors).toBeUndefined();
      expect(JSON.stringify(prof.data)).toContain('770001122');
      expect(JSON.stringify(gestionnaire.data)).toContain('null');
      expect(teachers.findByUserIds).toHaveBeenCalledTimes(1);
    });

    it('ne permet pas de lire le mot de passe haché', async () => {
      const response = await send('{ user(id: "u1") { passwordHash } }', {});

      expect(response.errors).toBeDefined();
    });
  });
});
