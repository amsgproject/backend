import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { ConfigurationAuthentification } from '../src/authentification/configuration-authentification';
import { GardeAuthentification } from '../src/authentification/garde-authentification';
import { JetonsService } from '../src/authentification/jetons.service';
import { GardePermissions } from '../src/commun/auth/garde-permissions';
import { Role } from '../src/commun/auth/role.enum';
import { formaterErreurGraphql } from '../src/commun/erreurs/formater-erreur-graphql';
import { AddTeaching } from '../src/programs/add-teaching';
import { CreateProgram } from '../src/programs/create-program';
import { DeleteProgram } from '../src/programs/delete-program';
import { GetProgram } from '../src/programs/get-program';
import {
  ProgramResolver,
  TEACHINGS_BATCH_LOADER,
} from '../src/programs/graphql/program.resolver';
import {
  InMemoryCourseCatalog,
  InMemoryProgramRepository,
  SequentialIdGenerator,
} from '../src/programs/in-memory-program-adapters';
import { ListProgramsPage } from '../src/programs/list-programs-page';
import { RemoveTeaching } from '../src/programs/remove-teaching';
import { UpdateProgram } from '../src/programs/update-program';
import { UpdateTeachingHours } from '../src/programs/update-teaching-hours';
import { Utilisateur } from '../src/utilisateurs/entities/utilisateur.entity';
import { UtilisateursService } from '../src/utilisateurs/utilisateurs.service';

interface GraphqlError {
  readonly message: string;
  readonly extensions: { readonly code: string };
}

interface GraphqlResponse<T> {
  readonly data?: T;
  readonly errors?: ReadonlyArray<GraphqlError>;
}

interface TeachingResponse {
  readonly courseId: string;
  readonly annualHours: number;
}

interface ProgramResponse {
  readonly id: string;
  readonly title: string;
  readonly description: string | null;
  readonly teachings: ReadonlyArray<TeachingResponse>;
}

class InMemoryActiveUsersLookup {
  private readonly users = new Map<string, Utilisateur>();

  register(id: string, role: Role): void {
    const user = new Utilisateur();
    user.id = id;
    user.email = `${id}@ecole.test`;
    user.prenom = 'Test';
    user.nom = role;
    user.role = role;
    user.actif = true;
    user.doitChangerMotDePasse = false;
    user.sessionsValidesDepuis = null;
    this.users.set(id, user);
  }

  trouverActif(id: string): Promise<Utilisateur | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }
}

class ProgramsE2eHarness {
  private constructor(
    private readonly app: INestApplication<App>,
    private readonly tokens: ReadonlyMap<Role, string>,
  ) {}

  static async boot(): Promise<ProgramsE2eHarness> {
    const repository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['1', '2', '3']);
    const idGenerator = new SequentialIdGenerator();
    const usersLookup = new InMemoryActiveUsersLookup();
    usersLookup.register('user-admin', Role.ADMIN);
    usersLookup.register('user-manager', Role.GESTIONNAIRE);
    usersLookup.register('user-teacher', Role.PROFESSEUR);

    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        JwtModule.register({}),
        GraphQLModule.forRoot<ApolloDriverConfig>({
          driver: ApolloDriver,
          autoSchemaFile: true,
          sortSchema: true,
          playground: false,
          context: ({ req, res }: { req: unknown; res: unknown }) => ({
            req,
            res,
          }),
          formatError: formaterErreurGraphql,
        }),
      ],
      providers: [
        ConfigurationAuthentification,
        JetonsService,
        GardePermissions,
        { provide: APP_GUARD, useClass: GardeAuthentification },
        { provide: UtilisateursService, useValue: usersLookup },
        { provide: TEACHINGS_BATCH_LOADER, useValue: repository },
        {
          provide: ListProgramsPage,
          useValue: new ListProgramsPage(repository),
        },
        { provide: GetProgram, useValue: new GetProgram(repository) },
        {
          provide: CreateProgram,
          useValue: new CreateProgram(repository, courseCatalog, idGenerator),
        },
        { provide: UpdateProgram, useValue: new UpdateProgram(repository) },
        { provide: DeleteProgram, useValue: new DeleteProgram(repository) },
        {
          provide: AddTeaching,
          useValue: new AddTeaching(repository, courseCatalog),
        },
        {
          provide: UpdateTeachingHours,
          useValue: new UpdateTeachingHours(repository),
        },
        { provide: RemoveTeaching, useValue: new RemoveTeaching(repository) },
        ProgramResolver,
      ],
    }).compile();

    const app: INestApplication<App> = moduleRef.createNestApplication();
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    await app.init();

    const jetons = moduleRef.get(JetonsService);
    const tokens = new Map<Role, string>([
      [Role.ADMIN, await jetons.signerAcces('user-admin')],
      [Role.GESTIONNAIRE, await jetons.signerAcces('user-manager')],
      [Role.PROFESSEUR, await jetons.signerAcces('user-teacher')],
    ]);

    return new ProgramsE2eHarness(app, tokens);
  }

  async graphql<T>(
    query: string,
    variables: Record<string, unknown>,
    role?: Role,
  ): Promise<GraphqlResponse<T>> {
    const req = request(this.app.getHttpServer()).post('/graphql');
    if (role !== undefined) {
      const token = this.tokens.get(role);
      if (token !== undefined) {
        req.set('Authorization', `Bearer ${token}`);
      }
    }
    const response = await req.send({ query, variables }).expect(200);
    return response.body as GraphqlResponse<T>;
  }

  close(): Promise<void> {
    return this.app.close();
  }
}

const CREATE_PROGRAM_MUTATION = `
  mutation CreateProgram($input: CreateProgramInput!) {
    createProgram(input: $input) {
      id
      title
      description
      teachings { courseId annualHours }
    }
  }
`;

const LIST_PROGRAMS_QUERY = `
  query Programs($filter: ProgramFilterInput) {
    programs(filter: $filter) {
      total
      elements {
        id
        title
        description
        teachings { courseId annualHours }
      }
    }
  }
`;

const GET_PROGRAM_QUERY = `
  query Program($id: ID!) {
    program(id: $id) {
      id
      title
      description
      teachings { courseId annualHours }
    }
  }
`;

const ADD_TEACHING_MUTATION = `
  mutation AddTeaching($id: ID!, $input: AddTeachingInput!) {
    addProgramTeaching(id: $id, input: $input) {
      id
      teachings { courseId annualHours }
    }
  }
`;

const UPDATE_TEACHING_HOURS_MUTATION = `
  mutation UpdateTeachingHours($id: ID!, $input: UpdateTeachingHoursInput!) {
    updateProgramTeachingHours(id: $id, input: $input) {
      id
      teachings { courseId annualHours }
    }
  }
`;

const REMOVE_TEACHING_MUTATION = `
  mutation RemoveTeaching($id: ID!, $input: RemoveTeachingInput!) {
    removeProgramTeaching(id: $id, input: $input) {
      id
      teachings { courseId annualHours }
    }
  }
`;

const UPDATE_PROGRAM_MUTATION = `
  mutation UpdateProgram($id: ID!, $input: UpdateProgramInput!) {
    updateProgram(id: $id, input: $input) {
      id
      title
      description
      teachings { courseId annualHours }
    }
  }
`;

const DELETE_PROGRAM_MUTATION = `
  mutation DeleteProgram($id: ID!) {
    deleteProgram(id: $id) {
      id
      title
      teachings { courseId annualHours }
    }
  }
`;

describe('Programs GraphQL (e2e)', () => {
  it('refuse les requêtes non authentifiées et les professeurs (RBAC CASL)', async () => {
    const harness = await ProgramsE2eHarness.boot();
    try {
      const anonymous = await harness.graphql(LIST_PROGRAMS_QUERY, {});
      expect(anonymous.errors?.[0].extensions.code).toBe('NON_AUTHENTIFIE');

      const teacherRead = await harness.graphql(
        LIST_PROGRAMS_QUERY,
        {},
        Role.PROFESSEUR,
      );
      expect(teacherRead.errors?.[0].extensions.code).toBe('INTERDIT');

      const teacherCreate = await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        { input: { title: 'Licence 1' } },
        Role.PROFESSEUR,
      );
      expect(teacherCreate.errors?.[0].extensions.code).toBe('INTERDIT');
    } finally {
      await harness.close();
    }
  });

  it('exécute le cycle complet création → consultation paginée → enseignements → modification → suppression (GESTIONNAIRE & ADMIN)', async () => {
    const harness = await ProgramsE2eHarness.boot();
    try {
      const created = await harness.graphql<{ createProgram: ProgramResponse }>(
        CREATE_PROGRAM_MUTATION,
        {
          input: {
            title: '  Master 1 GL  ',
            description: 'Génie logiciel',
            teachings: [{ courseId: '1', annualHours: 60 }],
          },
        },
        Role.GESTIONNAIRE,
      );
      expect(created.errors).toBeUndefined();
      expect(created.data?.createProgram).toEqual({
        id: 'program-1',
        title: 'Master 1 GL',
        description: 'Génie logiciel',
        teachings: [{ courseId: '1', annualHours: 60 }],
      });

      const page = await harness.graphql<{
        programs: { total: number; elements: ReadonlyArray<ProgramResponse> };
      }>(
        LIST_PROGRAMS_QUERY,
        { filter: { page: 1, taillePage: 10 } },
        Role.GESTIONNAIRE,
      );
      expect(page.errors).toBeUndefined();
      expect(page.data?.programs.total).toBe(1);
      expect(page.data?.programs.elements[0].teachings).toEqual([
        { courseId: '1', annualHours: 60 },
      ]);

      const added = await harness.graphql<{
        addProgramTeaching: ProgramResponse;
      }>(
        ADD_TEACHING_MUTATION,
        { id: 'program-1', input: { courseId: '2', annualHours: 30 } },
        Role.GESTIONNAIRE,
      );
      expect(added.errors).toBeUndefined();
      expect(added.data?.addProgramTeaching.teachings).toEqual([
        { courseId: '1', annualHours: 60 },
        { courseId: '2', annualHours: 30 },
      ]);

      const updatedHours = await harness.graphql<{
        updateProgramTeachingHours: ProgramResponse;
      }>(
        UPDATE_TEACHING_HOURS_MUTATION,
        { id: 'program-1', input: { courseId: '1', annualHours: 75 } },
        Role.GESTIONNAIRE,
      );
      expect(updatedHours.errors).toBeUndefined();
      expect(updatedHours.data?.updateProgramTeachingHours.teachings).toEqual([
        { courseId: '1', annualHours: 75 },
        { courseId: '2', annualHours: 30 },
      ]);

      const removed = await harness.graphql<{
        removeProgramTeaching: ProgramResponse;
      }>(
        REMOVE_TEACHING_MUTATION,
        { id: 'program-1', input: { courseId: '2' } },
        Role.GESTIONNAIRE,
      );
      expect(removed.errors).toBeUndefined();
      expect(removed.data?.removeProgramTeaching.teachings).toEqual([
        { courseId: '1', annualHours: 75 },
      ]);

      const updated = await harness.graphql<{ updateProgram: ProgramResponse }>(
        UPDATE_PROGRAM_MUTATION,
        {
          id: 'program-1',
          input: { title: 'Master 2 GL', description: 'Parcours final' },
        },
        Role.GESTIONNAIRE,
      );
      expect(updated.errors).toBeUndefined();
      expect(updated.data?.updateProgram.title).toBe('Master 2 GL');
      expect(updated.data?.updateProgram.description).toBe('Parcours final');

      const managerDelete = await harness.graphql(
        DELETE_PROGRAM_MUTATION,
        { id: 'program-1' },
        Role.GESTIONNAIRE,
      );
      expect(managerDelete.errors?.[0].extensions.code).toBe('INTERDIT');

      const adminDelete = await harness.graphql<{
        deleteProgram: ProgramResponse;
      }>(DELETE_PROGRAM_MUTATION, { id: 'program-1' }, Role.ADMIN);
      expect(adminDelete.errors).toBeUndefined();
      expect(adminDelete.data?.deleteProgram).toEqual({
        id: 'program-1',
        title: 'Master 2 GL',
        teachings: [{ courseId: '1', annualHours: 75 }],
      });

      const afterDelete = await harness.graphql(
        GET_PROGRAM_QUERY,
        { id: 'program-1' },
        Role.ADMIN,
      );
      expect(afterDelete.errors?.[0].extensions.code).toBe(
        'PROGRAMME_INTROUVABLE',
      );
    } finally {
      await harness.close();
    }
  });

  it('renvoie les codes métier explicites en cas de doublon, cours inconnu ou validation invalide', async () => {
    const harness = await ProgramsE2eHarness.boot();
    try {
      const invalidVolume = await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        {
          input: {
            title: 'Licence 1',
            teachings: [{ courseId: '1', annualHours: 0 }],
          },
        },
        Role.ADMIN,
      );
      expect(invalidVolume.errors?.[0].extensions.code).toBe(
        'REQUETE_INVALIDE',
      );

      const duplicate = await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        {
          input: {
            title: 'Licence 1',
            teachings: [
              { courseId: '1', annualHours: 30 },
              { courseId: '1', annualHours: 20 },
            ],
          },
        },
        Role.ADMIN,
      );
      expect(duplicate.errors?.[0].extensions.code).toBe(
        'MATIERE_DEJA_DANS_PROGRAMME',
      );

      const unknownCourse = await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        {
          input: {
            title: 'Licence 1',
            teachings: [{ courseId: '999', annualHours: 30 }],
          },
        },
        Role.ADMIN,
      );
      expect(unknownCourse.errors?.[0].extensions.code).toBe(
        'MATIERE_INTROUVABLE',
      );
    } finally {
      await harness.close();
    }
  });
});
