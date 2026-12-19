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
import { NoClassDescription } from '../src/classes/class-description';
import { CreateSchoolClass } from '../src/classes/create-school-class';
import { GetSchoolClass } from '../src/classes/get-school-class';
import {
  InMemorySchoolClassRepository,
  SequentialClassIdGenerator,
} from '../src/classes/in-memory-school-class-adapters';
import { SchoolClass } from '../src/classes/school-class';
import { PermissionsGuard } from '../src/commun/auth/garde-permissions';
import { Role } from '../src/commun/auth/role.enum';
import { formatGraphqlError } from '../src/commun/erreurs/formater-erreur-graphql';
import { CancelSession } from '../src/sessions/cancel-session';
import { GetTeachingHoursSummary } from '../src/sessions/get-teaching-hours-summary';
import { SessionResolver } from '../src/sessions/graphql/session.resolver';
import {
  FixedDurationPolicy,
  InMemoryClassTeachingCatalog,
  InMemoryTeacherCatalog,
  InMemorySessionRepository,
  SequentialSessionIdGenerator,
} from '../src/sessions/in-memory-session-adapters';
import { ListClassSessions } from '../src/sessions/list-class-sessions';
import { ListTeachingSessions } from '../src/sessions/list-teaching-sessions';
import { ScheduleSession } from '../src/sessions/schedule-session';
import { UpdateSession } from '../src/sessions/update-session';
import { ListTeacherSessions } from '../src/sessions/list-teacher-sessions';
import { AssignSessionTeacher } from '../src/sessions/assign-session-teacher';
import { UnassignSessionTeacher } from '../src/sessions/unassign-session-teacher';
import { User } from '../src/utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../src/utilisateurs/utilisateurs.service';

const ANGULAR_TEACHER_ID = '5293f28e-8118-46bd-98f2-886473ac2ce9';

interface GraphqlError {
  readonly message: string;
  readonly extensions: { readonly code: string };
}

interface GraphqlResponse<T> {
  readonly data?: T;
  readonly errors?: ReadonlyArray<GraphqlError>;
}

interface SessionResponse {
  readonly id: string;
  readonly classId: string;
  readonly courseId: string;
  readonly date: string;
  readonly startTime: string;
  readonly durationMinutes: number;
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

class CountingGetSchoolClass extends GetSchoolClass {
  private loads = 0;

  override execute(id: string): Promise<SchoolClass> {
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

class SessionsE2eHarness {
  constructor(
    private readonly app: INestApplication<App>,
    private readonly tokens: ReadonlyMap<Role, string>,
    readonly getSchoolClassCounter: CountingGetSchoolClass,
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

class SessionsE2eBootstrapper {
  async boot(): Promise<SessionsE2eHarness> {
    const classRepository = new InMemorySchoolClassRepository();
    const createSchoolClass = new CreateSchoolClass(
      classRepository,
      new SequentialClassIdGenerator(),
    );
    await createSchoolClass.execute('4ème A', new NoClassDescription());
    await createSchoolClass.execute('4ème B', new NoClassDescription());
    const getSchoolClass = new CountingGetSchoolClass(classRepository);

    const catalog = new InMemoryClassTeachingCatalog();
    catalog.registerClassWithProgram('class-1', [
      { courseId: '1', annualHours: 4 },
      { courseId: '2', annualHours: 3 },
    ]);
    catalog.registerClassWithProgram('class-2', [
      { courseId: '1', annualHours: 4 },
    ]);
    const sessions = new InMemorySessionRepository();
    sessions.registerActiveTeacher(ANGULAR_TEACHER_ID);
    const teachers = new InMemoryTeacherCatalog();
    teachers.registerActiveTeacher('teacher-1');
    teachers.registerActiveTeacher('teacher-2');
    const idGenerator = new SequentialSessionIdGenerator();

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
        { provide: GetSchoolClass, useValue: getSchoolClass },
        {
          provide: ListClassSessions,
          useValue: new ListClassSessions(sessions, catalog),
        },
        {
          provide: ListTeachingSessions,
          useValue: new ListTeachingSessions(sessions, catalog),
        },
        {
          provide: GetTeachingHoursSummary,
          useValue: new GetTeachingHoursSummary(sessions, catalog),
        },
        {
          provide: ScheduleSession,
          useValue: new ScheduleSession(
            sessions,
            catalog,
            idGenerator,
            new FixedDurationPolicy(),
            teachers,
          ),
        },
        {
          provide: ListTeacherSessions,
          useValue: new ListTeacherSessions(sessions, teachers),
        },
        {
          provide: AssignSessionTeacher,
          useValue: new AssignSessionTeacher(sessions, teachers),
        },
        {
          provide: UnassignSessionTeacher,
          useValue: new UnassignSessionTeacher(sessions),
        },
        {
          provide: UpdateSession,
          useValue: new UpdateSession(
            sessions,
            catalog,
            new FixedDurationPolicy(),
          ),
        },
        { provide: CancelSession, useValue: new CancelSession(sessions) },
        SessionResolver,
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

    return new SessionsE2eHarness(app, tokens, getSchoolClass);
  }
}

const SCHEDULE_SESSION_MUTATION = `
  mutation ScheduleSession($input: ScheduleSessionInput!) {
    scheduleSession(input: $input) {
      id classId courseId date startTime durationMinutes
    }
  }
`;

const UPDATE_SESSION_MUTATION = `
  mutation UpdateSession($id: ID!, $input: UpdateSessionInput!) {
    updateSession(id: $id, input: $input) {
      id date startTime durationMinutes
    }
  }
`;

const CANCEL_SESSION_MUTATION = `
  mutation CancelSession($id: ID!) {
    cancelSession(id: $id) { id }
  }
`;

const CLASS_SESSIONS_QUERY = `
  query ClassSessions($classId: ID!, $filter: SessionFilterInput) {
    classSessions(classId: $classId, filter: $filter) {
      total
      elements {
        id courseId date startTime durationMinutes
        schoolClass { id name }
      }
    }
  }
`;

const TEACHING_SESSIONS_QUERY = `
  query TeachingSessions($classId: ID!, $courseId: ID!) {
    teachingSessions(classId: $classId, courseId: $courseId) {
      total
      elements { id startTime }
    }
  }
`;

const SUMMARY_QUERY = `
  query Summary($classId: ID!, $courseId: ID!) {
    teachingHoursSummary(classId: $classId, courseId: $courseId) {
      classId courseId plannedMinutes scheduledMinutes remainingMinutes
    }
  }
`;

describe('Teaching Sessions GraphQL (e2e)', () => {
  it('affecte puis retire un professeur avec contrôle des droits et de l’exclusivité', async () => {
    const harness = await new SessionsE2eBootstrapper().boot();
    const assign = `mutation($input: AssignSessionTeacherInput!) { assignSessionTeacher(input: $input) { id teacherId } }`;
    const unassign = `mutation($input: UnassignSessionTeacherInput!) { unassignSessionTeacher(input: $input) { id teacherId } }`;
    try {
      await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-14',
            startTime: '08:00',
          },
        },
        Role.MANAGER,
      );
      const variables = {
        input: { sessionId: 'session-1', teacherId: 'teacher-1' },
      };
      const forbidden = await harness.graphql(assign, variables, Role.TEACHER);
      expect(forbidden.errors?.[0].extensions.code).toBe('FORBIDDEN');
      const assigned = await harness.graphql<{
        assignSessionTeacher: { teacherId: string };
      }>(assign, variables, Role.MANAGER);
      expect(assigned.errors).toBeUndefined();
      expect(assigned.data?.assignSessionTeacher.teacherId).toBe('teacher-1');
      const duplicate = await harness.graphql(assign, variables, Role.MANAGER);
      expect(duplicate.errors?.[0].extensions.code).toBe(
        'SEANCE_A_DEJA_UN_PROFESSEUR',
      );
      const removed = await harness.graphql<{
        unassignSessionTeacher: { teacherId: string | null };
      }>(unassign, { input: { sessionId: 'session-1' } }, Role.MANAGER);
      expect(removed.errors).toBeUndefined();
      expect(removed.data?.unassignSessionTeacher.teacherId).toBeNull();
      const empty = await harness.graphql(
        unassign,
        { input: { sessionId: 'session-1' } },
        Role.MANAGER,
      );
      expect(empty.errors?.[0].extensions.code).toBe('SEANCE_SANS_PROFESSEUR');
    } finally {
      await harness.close();
    }
  });
  it('programme avec un professeur, contrôle les conflits et restitue son planning paginé', async () => {
    const harness = await new SessionsE2eBootstrapper().boot();
    const schedule = `mutation($input: ScheduleSessionInput!) {
      scheduleSession(input: $input) { id teacherId }
    }`;
    const planning = `query($teacherId: ID!, $filter: SessionFilterInput) {
      teacherSessions(teacherId: $teacherId, filter: $filter) {
        total elements { id teacherId startTime }
      }
    }`;
    try {
      const created = await harness.graphql<{
        scheduleSession: { id: string; teacherId: string };
      }>(
        schedule,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-14',
            startTime: '08:00',
            teacherId: 'teacher-1',
          },
        },
        Role.MANAGER,
      );
      expect(created.errors).toBeUndefined();
      expect(created.data?.scheduleSession.teacherId).toBe('teacher-1');
      const conflict = await harness.graphql(
        schedule,
        {
          input: {
            classId: 'class-2',
            courseId: '1',
            date: '2026-09-14',
            startTime: '09:00',
            teacherId: 'teacher-1',
          },
        },
        Role.MANAGER,
      );
      expect(conflict.errors?.[0].extensions.code).toBe(
        'PROFESSEUR_CHEVAUCHEMENT_HORAIRE',
      );
      const unknown = await harness.graphql(
        schedule,
        {
          input: {
            classId: 'class-2',
            courseId: '1',
            date: '2026-09-14',
            startTime: '10:00',
            teacherId: 'unknown',
          },
        },
        Role.MANAGER,
      );
      expect(unknown.errors?.[0].extensions.code).toBe(
        'PROFESSEUR_INTROUVABLE',
      );
      const page = await harness.graphql<{
        teacherSessions: {
          total: number;
          elements: { id: string; teacherId: string; startTime: string }[];
        };
      }>(
        planning,
        {
          teacherId: 'teacher-1',
          filter: { page: 1, pageSize: 1 },
        },
        Role.MANAGER,
      );
      expect(page.errors).toBeUndefined();
      expect(page.data?.teacherSessions).toEqual({
        total: 1,
        elements: [
          {
            id: created.data?.scheduleSession.id,
            teacherId: 'teacher-1',
            startTime: '08:00',
          },
        ],
      });
      const forbidden = await harness.graphql(
        planning,
        { teacherId: 'teacher-1' },
        Role.TEACHER,
      );
      expect(forbidden.errors?.[0].extensions.code).toBe('FORBIDDEN');
    } finally {
      await harness.close();
    }
  });

  it('applique RBAC : refuse un appel anonyme et interdit la programmation au rôle PROFESSEUR', async () => {
    const harness = await new SessionsE2eBootstrapper().boot();
    try {
      const anonymous = await harness.graphql(CLASS_SESSIONS_QUERY, {
        classId: 'class-1',
      });
      expect(anonymous.errors?.[0].extensions.code).toBe('NOT_AUTHENTICATED');

      const teacherSchedule = await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-14',
            startTime: '08:00',
          },
        },
        Role.TEACHER,
      );
      expect(teacherSchedule.errors?.[0].extensions.code).toBe('FORBIDDEN');
    } finally {
      await harness.close();
    }
  });

  it('affecte un professeur à une séance du samedi et bloque les conflits entre classes', async () => {
    const harness = await new SessionsE2eBootstrapper().boot();
    const scheduleWithTeacher = `
      mutation ($input: ScheduleSessionInput!) {
        scheduleSession(input: $input) { id teacherUserId }
      }
    `;
    const week = `
      query ($classId: ID!, $weekOf: String!) {
        classSessions(classId: $classId, weekOf: $weekOf) { total elements { date teacherUserId } }
      }
    `;
    const input = {
      classId: 'class-1',
      courseId: '1',
      date: '2026-12-19',
      startTime: '08:00',
      teacherUserId: ANGULAR_TEACHER_ID,
    };
    try {
      const created = await harness.graphql<{
        scheduleSession: { id: string; teacherUserId: string };
      }>(scheduleWithTeacher, { input }, Role.MANAGER);
      expect(created.errors).toBeUndefined();
      expect(created.data?.scheduleSession.teacherUserId).toBe(
        ANGULAR_TEACHER_ID,
      );

      const overlapping = { ...input, classId: 'class-2', startTime: '09:00' };
      const conflict = await harness.graphql(
        scheduleWithTeacher,
        { input: overlapping },
        Role.MANAGER,
      );
      expect(conflict.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_TEACHER_OVERLAP',
      );
      const unknownTeacher = await harness.graphql(
        scheduleWithTeacher,
        {
          input: {
            ...overlapping,
            teacherUserId: 'af49d5c0-87f2-4f97-8142-d38fa79fcc28',
          },
        },
        Role.MANAGER,
      );
      expect(unknownTeacher.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_TEACHER_UNAVAILABLE',
      );

      const nextMonday = await harness.graphql(
        scheduleWithTeacher,
        {
          input: { ...input, date: '2026-12-21' },
        },
        Role.MANAGER,
      );
      expect(nextMonday.errors).toBeUndefined();

      const variables = { classId: 'class-1', weekOf: '2026-12-14' };
      const timetable = await harness.graphql(week, variables, Role.MANAGER);
      expect(timetable.data).toEqual({
        classSessions: {
          total: 1,
          elements: [{ date: input.date, teacherUserId: ANGULAR_TEACHER_ID }],
        },
      });
      const forbidden = await harness.graphql(week, variables, Role.TEACHER);
      expect(forbidden.errors?.[0].extensions.code).toBe('FORBIDDEN');

      const cancelled = await harness.graphql(
        CANCEL_SESSION_MUTATION,
        {
          id: created.data?.scheduleSession.id,
        },
        Role.ADMIN,
      );
      expect(cancelled.errors).toBeUndefined();
      const released = await harness.graphql(
        scheduleWithTeacher,
        { input: overlapping },
        Role.MANAGER,
      );
      expect(released.errors).toBeUndefined();
    } finally {
      await harness.close();
    }
  });

  it('exécute le cycle complet : programmation (durée par défaut) → règles métier → bilan → DataLoader → modification → annulation', async () => {
    const harness = await new SessionsE2eBootstrapper().boot();
    try {
      const scheduled = await harness.graphql<{
        scheduleSession: SessionResponse;
      }>(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-14',
            startTime: '08:00',
          },
        },
        Role.MANAGER,
      );
      expect(scheduled.errors).toBeUndefined();
      expect(scheduled.data?.scheduleSession).toEqual({
        id: 'session-1',
        classId: 'class-1',
        courseId: '1',
        date: '2026-09-14',
        startTime: '08:00',
        durationMinutes: 120,
      });

      await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '2',
            date: '2026-09-14',
            startTime: '10:00',
            durationMinutes: 180,
          },
        },
        Role.MANAGER,
      );

      const overlapping = await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-14',
            startTime: '09:00',
          },
        },
        Role.MANAGER,
      );
      expect(overlapping.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_OVERLAP',
      );

      const tooShort = await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-15',
            startTime: '08:00',
            durationMinutes: 60,
          },
        },
        Role.MANAGER,
      );
      expect(tooShort.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_DURATION_TOO_SHORT',
      );

      await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-15',
            startTime: '08:00',
          },
        },
        Role.MANAGER,
      );
      const exceeding = await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-1',
            courseId: '1',
            date: '2026-09-16',
            startTime: '08:00',
          },
        },
        Role.MANAGER,
      );
      expect(exceeding.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_HOURS_EXCEEDED',
      );

      const otherClass = await harness.graphql(
        SCHEDULE_SESSION_MUTATION,
        {
          input: {
            classId: 'class-2',
            courseId: '1',
            date: '2026-09-14',
            startTime: '08:00',
          },
        },
        Role.MANAGER,
      );
      expect(otherClass.errors).toBeUndefined();

      const summary = await harness.graphql<{
        teachingHoursSummary: Record<string, unknown>;
      }>(SUMMARY_QUERY, { classId: 'class-1', courseId: '1' }, Role.MANAGER);
      expect(summary.data?.teachingHoursSummary).toEqual({
        classId: 'class-1',
        courseId: '1',
        plannedMinutes: 240,
        scheduledMinutes: 240,
        remainingMinutes: 0,
      });

      harness.getSchoolClassCounter.resetCount();
      const classSessions = await harness.graphql<{
        classSessions: {
          total: number;
          elements: ReadonlyArray<{
            id: string;
            schoolClass: { id: string; name: string };
          }>;
        };
      }>(CLASS_SESSIONS_QUERY, { classId: 'class-1' }, Role.MANAGER);
      expect(classSessions.errors).toBeUndefined();
      expect(classSessions.data?.classSessions.total).toBe(3);
      expect(
        classSessions.data?.classSessions.elements.map(
          (session) => session.schoolClass.name,
        ),
      ).toEqual(['4ème A', '4ème A', '4ème A']);
      expect(harness.getSchoolClassCounter.loadCount()).toBe(1);

      const teachingSessions = await harness.graphql<{
        teachingSessions: { total: number };
      }>(
        TEACHING_SESSIONS_QUERY,
        { classId: 'class-1', courseId: '1' },
        Role.MANAGER,
      );
      expect(teachingSessions.data?.teachingSessions.total).toBe(2);

      const moved = await harness.graphql<{ updateSession: SessionResponse }>(
        UPDATE_SESSION_MUTATION,
        {
          id: 'session-1',
          input: { date: '2026-09-17', startTime: '14:00' },
        },
        Role.MANAGER,
      );
      expect(moved.errors).toBeUndefined();
      expect(moved.data?.updateSession).toMatchObject({
        date: '2026-09-17',
        startTime: '14:00',
        durationMinutes: 120,
      });

      const managerCancel = await harness.graphql(
        CANCEL_SESSION_MUTATION,
        { id: 'session-1' },
        Role.MANAGER,
      );
      expect(managerCancel.errors?.[0].extensions.code).toBe('FORBIDDEN');

      const adminCancel = await harness.graphql(
        CANCEL_SESSION_MUTATION,
        { id: 'session-1' },
        Role.ADMIN,
      );
      expect(adminCancel.errors).toBeUndefined();

      const summaryAfterCancel = await harness.graphql<{
        teachingHoursSummary: { remainingMinutes: number };
      }>(SUMMARY_QUERY, { classId: 'class-1', courseId: '1' }, Role.ADMIN);
      expect(
        summaryAfterCancel.data?.teachingHoursSummary.remainingMinutes,
      ).toBe(120);

      const cancelAgain = await harness.graphql(
        CANCEL_SESSION_MUTATION,
        { id: 'session-1' },
        Role.ADMIN,
      );
      expect(cancelAgain.errors?.[0].extensions.code).toBe(
        'TEACHING_SESSION_NOT_FOUND',
      );
    } finally {
      await harness.close();
    }
  });
});
