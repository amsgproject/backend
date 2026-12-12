import { ApolloDriver, ApolloDriverConfig } from '@nestjs/apollo';
import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { GraphQLModule } from '@nestjs/graphql';
import { JwtModule } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import * as request from 'supertest';
import { App } from 'supertest/types';
import { AuthenticationConfiguration } from '../src/authentification/configuration-authentification';
import { AuthenticationGuard } from '../src/authentification/garde-authentification';
import { TokensService } from '../src/authentification/jetons.service';
import { AssignProgram } from '../src/classes/assign-program';
import { CreateSchoolClass } from '../src/classes/create-school-class';
import { DeleteSchoolClass } from '../src/classes/delete-school-class';
import { GetSchoolClass } from '../src/classes/get-school-class';
import { SchoolClassResolver } from '../src/classes/graphql/school-class.resolver';
import {
  InMemorySchoolClassRepository,
  SequentialClassIdGenerator,
} from '../src/classes/in-memory-school-class-adapters';
import { ListClassesByProgram } from '../src/classes/list-classes-by-program';
import { ListSchoolClassesPage } from '../src/classes/list-school-classes-page';
import { GetProgramCatalog } from '../src/classes/persistence/get-program-catalog';
import { UnassignProgram } from '../src/classes/unassign-program';
import { UpdateSchoolClass } from '../src/classes/update-school-class';
import { PermissionsGuard } from '../src/commun/auth/garde-permissions';
import { Role } from '../src/commun/auth/role.enum';
import { formatGraphqlError } from '../src/commun/erreurs/formater-erreur-graphql';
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
import { Program } from '../src/programs/program';
import { RemoveTeaching } from '../src/programs/remove-teaching';
import { UpdateProgram } from '../src/programs/update-program';
import { UpdateTeachingHours } from '../src/programs/update-teaching-hours';
import { User } from '../src/utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../src/utilisateurs/utilisateurs.service';

interface GraphqlError {
  readonly message: string;
  readonly extensions: { readonly code: string };
}

interface GraphqlResponse<T> {
  readonly data?: T;
  readonly errors?: ReadonlyArray<GraphqlError>;
}

interface SchoolClassResponse {
  readonly id: string;
  readonly name: string;
  readonly description: string | null;
  readonly assignedProgramId: string | null;
  readonly program: {
    readonly id: string;
    readonly title: string;
    readonly teachings: ReadonlyArray<{
      readonly courseId: string;
      readonly annualHours: number;
    }>;
  } | null;
}

class InMemoryActiveUsersLookup {
  private readonly users = new Map<string, User>();

  register(id: string, role: Role): void {
    const user = new User();
    user.id = id;
    user.email = `${id}@ecole.test`;
    user.firstName = 'Test';
    user.lastName = role;
    user.role = role;
    user.active = true;
    user.mustChangePassword = false;
    user.sessionsValidSince = null;
    this.users.set(id, user);
  }

  findActive(id: string): Promise<User | null> {
    return Promise.resolve(this.users.get(id) ?? null);
  }
}

class CountingGetProgram extends GetProgram {
  private loads = 0;

  override execute(id: string): Promise<Program> {
    this.loads += 1;
    return super.execute(id);
  }

  resetCount(): void {
    this.loads = 0;
  }

  loadCount(): number {
    return this.loads;
  }
}

class ClassesE2eHarness {
  constructor(
    private readonly app: INestApplication<App>,
    private readonly tokens: ReadonlyMap<Role, string>,
    readonly getProgramCounter: CountingGetProgram,
  ) {}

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

class ClassesE2eBootstrapper {
  async boot(): Promise<ClassesE2eHarness> {
    const classRepository = new InMemorySchoolClassRepository();
    const classIdGenerator = new SequentialClassIdGenerator();
    const programRepository = new InMemoryProgramRepository();
    const courseCatalog = new InMemoryCourseCatalog(['1', '2']);
    const programIdGenerator = new SequentialIdGenerator();
    const getProgram = new CountingGetProgram(programRepository);
    const programCatalog = new GetProgramCatalog(getProgram);

    const usersLookup = new InMemoryActiveUsersLookup();
    usersLookup.register('user-admin', Role.ADMIN);
    usersLookup.register('user-manager', Role.MANAGER);
    usersLookup.register('user-teacher', Role.TEACHER);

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
          formatError: formatGraphqlError,
        }),
      ],
      providers: [
        AuthenticationConfiguration,
        TokensService,
        PermissionsGuard,
        { provide: APP_GUARD, useClass: AuthenticationGuard },
        { provide: UsersService, useValue: usersLookup },
        { provide: TEACHINGS_BATCH_LOADER, useValue: programRepository },
        {
          provide: ListProgramsPage,
          useValue: new ListProgramsPage(programRepository),
        },
        { provide: GetProgram, useValue: getProgram },
        {
          provide: CreateProgram,
          useValue: new CreateProgram(
            programRepository,
            courseCatalog,
            programIdGenerator,
          ),
        },
        {
          provide: UpdateProgram,
          useValue: new UpdateProgram(programRepository),
        },
        {
          provide: DeleteProgram,
          useValue: new DeleteProgram(programRepository),
        },
        {
          provide: AddTeaching,
          useValue: new AddTeaching(programRepository, courseCatalog),
        },
        {
          provide: UpdateTeachingHours,
          useValue: new UpdateTeachingHours(programRepository),
        },
        {
          provide: RemoveTeaching,
          useValue: new RemoveTeaching(programRepository),
        },
        ProgramResolver,
        {
          provide: ListSchoolClassesPage,
          useValue: new ListSchoolClassesPage(classRepository),
        },
        {
          provide: GetSchoolClass,
          useValue: new GetSchoolClass(classRepository),
        },
        {
          provide: CreateSchoolClass,
          useValue: new CreateSchoolClass(classRepository, classIdGenerator),
        },
        {
          provide: UpdateSchoolClass,
          useValue: new UpdateSchoolClass(classRepository),
        },
        {
          provide: DeleteSchoolClass,
          useValue: new DeleteSchoolClass(classRepository),
        },
        {
          provide: AssignProgram,
          useValue: new AssignProgram(classRepository, programCatalog),
        },
        {
          provide: UnassignProgram,
          useValue: new UnassignProgram(classRepository),
        },
        {
          provide: ListClassesByProgram,
          useValue: new ListClassesByProgram(classRepository, programCatalog),
        },
        SchoolClassResolver,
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

    const tokensService = moduleRef.get(TokensService);
    const tokens = new Map<Role, string>([
      [Role.ADMIN, await tokensService.signAccess('user-admin')],
      [Role.MANAGER, await tokensService.signAccess('user-manager')],
      [Role.TEACHER, await tokensService.signAccess('user-teacher')],
    ]);

    return new ClassesE2eHarness(app, tokens, getProgram);
  }
}

const CREATE_PROGRAM_MUTATION = `
  mutation CreateProgram($input: CreateProgramInput!) {
    createProgram(input: $input) { id title }
  }
`;

const CREATE_CLASS_MUTATION = `
  mutation CreateSchoolClass($input: CreateSchoolClassInput!) {
    createSchoolClass(input: $input) {
      id
      name
      description
      assignedProgramId
      program { id title teachings { courseId annualHours } }
    }
  }
`;

const ASSIGN_PROGRAM_MUTATION = `
  mutation AssignProgram($input: AssignProgramInput!) {
    assignProgramToClass(input: $input) {
      id
      name
      assignedProgramId
      program { id title teachings { courseId annualHours } }
    }
  }
`;

const UNASSIGN_PROGRAM_MUTATION = `
  mutation UnassignProgram($classId: ID!) {
    unassignProgramFromClass(classId: $classId) {
      id
      name
      assignedProgramId
      program { id title }
    }
  }
`;

const LIST_CLASSES_QUERY = `
  query SchoolClasses($filter: SchoolClassFilterInput) {
    schoolClasses(filter: $filter) {
      total
      elements {
        id
        name
        description
        assignedProgramId
        program { id title teachings { courseId annualHours } }
      }
    }
  }
`;

const LIST_CLASSES_BY_PROGRAM_QUERY = `
  query ClassesByProgram($programId: ID!, $filter: SchoolClassFilterInput) {
    classesByProgram(programId: $programId, filter: $filter) {
      total
      elements {
        id
        name
        assignedProgramId
      }
    }
  }
`;

const DELETE_CLASS_MUTATION = `
  mutation DeleteSchoolClass($id: ID!) {
    deleteSchoolClass(id: $id) { id name }
  }
`;

describe('SchoolClasses & Program Assignment GraphQL (e2e)', () => {
  it('applique RBAC : refuse un appel non authentifié et interdit les opérations Classe au rôle TEACHER', async () => {
    const harness = await new ClassesE2eBootstrapper().boot();
    try {
      const anonymous = await harness.graphql(LIST_CLASSES_QUERY, {});
      expect(anonymous.errors?.[0].extensions.code).toBe('NOT_AUTHENTICATED');

      const teacherRead = await harness.graphql(
        LIST_CLASSES_QUERY,
        {},
        Role.TEACHER,
      );
      expect(teacherRead.errors?.[0].extensions.code).toBe('FORBIDDEN');
    } finally {
      await harness.close();
    }
  });

  it('exécute le cycle complet : création classe → attribution programme → DataLoader sans N+1 → conflit double attribution → consultation inverse → retrait → suppression', async () => {
    const harness = await new ClassesE2eBootstrapper().boot();
    try {
      await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        {
          input: {
            title: 'Programme 4ème',
            teachings: [{ courseId: '1', annualHours: 60 }],
          },
        },
        Role.MANAGER,
      );
      await harness.graphql(
        CREATE_PROGRAM_MUTATION,
        { input: { title: 'Programme 4ème Renforcé' } },
        Role.MANAGER,
      );

      const createdA = await harness.graphql<{
        createSchoolClass: SchoolClassResponse;
      }>(
        CREATE_CLASS_MUTATION,
        { input: { name: '  4ème A  ', description: 'Section européenne' } },
        Role.MANAGER,
      );
      expect(createdA.errors).toBeUndefined();
      expect(createdA.data?.createSchoolClass).toEqual({
        id: 'class-1',
        name: '4ème A',
        description: 'Section européenne',
        assignedProgramId: null,
        program: null,
      });

      await harness.graphql(
        CREATE_CLASS_MUTATION,
        { input: { name: '4ème B' } },
        Role.MANAGER,
      );

      const assignedA = await harness.graphql<{
        assignProgramToClass: SchoolClassResponse;
      }>(
        ASSIGN_PROGRAM_MUTATION,
        { input: { classId: 'class-1', programId: 'program-1' } },
        Role.MANAGER,
      );
      expect(assignedA.errors).toBeUndefined();
      expect(assignedA.data?.assignProgramToClass.program).toEqual({
        id: 'program-1',
        title: 'Programme 4ème',
        teachings: [{ courseId: '1', annualHours: 60 }],
      });

      await harness.graphql(
        ASSIGN_PROGRAM_MUTATION,
        { input: { classId: 'class-2', programId: 'program-1' } },
        Role.MANAGER,
      );

      const duplicateAssign = await harness.graphql(
        ASSIGN_PROGRAM_MUTATION,
        { input: { classId: 'class-1', programId: 'program-2' } },
        Role.MANAGER,
      );
      expect(duplicateAssign.errors?.[0].extensions.code).toBe(
        'CLASSE_A_DEJA_UN_PROGRAMME',
      );

      harness.getProgramCounter.resetCount();
      const listed = await harness.graphql<{
        schoolClasses: {
          total: number;
          elements: ReadonlyArray<SchoolClassResponse>;
        };
      }>(LIST_CLASSES_QUERY, {}, Role.MANAGER);
      expect(listed.errors).toBeUndefined();
      expect(listed.data?.schoolClasses.total).toBe(2);
      expect(harness.getProgramCounter.loadCount()).toBe(1);

      const byProgram = await harness.graphql<{
        classesByProgram: {
          total: number;
          elements: ReadonlyArray<{
            id: string;
            name: string;
            assignedProgramId: string;
          }>;
        };
      }>(
        LIST_CLASSES_BY_PROGRAM_QUERY,
        { programId: 'program-1' },
        Role.MANAGER,
      );
      expect(byProgram.errors).toBeUndefined();
      expect(byProgram.data?.classesByProgram).toEqual({
        total: 2,
        elements: [
          { id: 'class-1', name: '4ème A', assignedProgramId: 'program-1' },
          { id: 'class-2', name: '4ème B', assignedProgramId: 'program-1' },
        ],
      });

      const unassignedA = await harness.graphql<{
        unassignProgramFromClass: SchoolClassResponse;
      }>(UNASSIGN_PROGRAM_MUTATION, { classId: 'class-1' }, Role.MANAGER);
      expect(unassignedA.errors).toBeUndefined();
      expect(unassignedA.data?.unassignProgramFromClass.assignedProgramId).toBe(
        null,
      );
      expect(unassignedA.data?.unassignProgramFromClass.program).toBe(null);

      const unassignedAgain = await harness.graphql(
        UNASSIGN_PROGRAM_MUTATION,
        { classId: 'class-1' },
        Role.MANAGER,
      );
      expect(unassignedAgain.errors?.[0].extensions.code).toBe(
        'CLASSE_SANS_PROGRAMME',
      );

      await harness.graphql(
        ASSIGN_PROGRAM_MUTATION,
        { input: { classId: 'class-1', programId: 'program-2' } },
        Role.MANAGER,
      );

      const managerDelete = await harness.graphql(
        DELETE_CLASS_MUTATION,
        { id: 'class-2' },
        Role.MANAGER,
      );
      expect(managerDelete.errors?.[0].extensions.code).toBe('FORBIDDEN');

      const adminDelete = await harness.graphql(
        DELETE_CLASS_MUTATION,
        { id: 'class-2' },
        Role.ADMIN,
      );
      expect(adminDelete.errors).toBeUndefined();

      const byProgramAfterDelete = await harness.graphql<{
        classesByProgram: { total: number; elements: ReadonlyArray<unknown> };
      }>(LIST_CLASSES_BY_PROGRAM_QUERY, { programId: 'program-1' }, Role.ADMIN);
      expect(byProgramAfterDelete.data?.classesByProgram).toEqual({
        total: 0,
        elements: [],
      });
    } finally {
      await harness.close();
    }
  });
});
