import { Module } from '@nestjs/common';
import { ClockingEntity } from '../pointages/pointage.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassesModule } from '../classes/classes.module';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { SettingsModule } from '../parametres/parametres.module';
import { SettingsRegistry } from '../parametres/registre-parametres';
import { ProgramsModule } from '../programs/programs.module';
import { TeachersModule } from '../professeurs/professeurs.module';
import { TeacherCatalog } from './assigned-teacher';
import { AssignSessionTeacher } from './assign-session-teacher';
import { UnassignSessionTeacher } from './unassign-session-teacher';
import { ListTeacherSessions } from './list-teacher-sessions';
import { ModuleTeacherCatalog } from './persistence/module-teacher-catalog';
import { CancelSession } from './cancel-session';
import { GetTeachingHoursSummary } from './get-teaching-hours-summary';
import { SessionResolver } from './graphql/session.resolver';
import { ListClassSessions } from './list-class-sessions';
import { ListTeachingSessions } from './list-teaching-sessions';
import { ModuleClassTeachingCatalog } from './persistence/module-class-teaching-catalog';
import { SessionOrmEntity } from './persistence/session.orm-entity';
import { TypeOrmSessionRepository } from './persistence/typeorm-session-repository';
import { UuidSessionIdGenerator } from './persistence/uuid-session-id-generator';
import { SettingsDurationPolicy } from './persistence/settings-duration-policy';
import { ScheduleSession } from './schedule-session';
import { TeachingSessionDurationPolicy } from './session-duration';
import { TEACHING_SESSION_SETTINGS } from './teaching-session-settings';
import {
  ClassTeachingCatalog,
  TeachingSessionIdGenerator,
  TeachingSessionRepository,
} from './session';
import { UpdateSession } from './update-session';

export const TEACHING_SESSION_REPOSITORY = Symbol(
  'TEACHING_SESSION_REPOSITORY',
);
export const CLASS_TEACHING_CATALOG = Symbol('CLASS_TEACHING_CATALOG');
export const TEACHING_SESSION_ID_GENERATOR = Symbol(
  'TEACHING_SESSION_ID_GENERATOR',
);
export const TEACHING_SESSION_DURATION_POLICY = Symbol(
  'TEACHING_SESSION_DURATION_POLICY',
);
export const TEACHER_CATALOG = Symbol('TEACHER_CATALOG');

@Module({
  imports: [
    TypeOrmModule.forFeature([SessionOrmEntity, ClockingEntity]),
    ClassesModule,
    ProgramsModule,
    TeachersModule,
    SettingsModule,
  ],
  providers: [
    PermissionsGuard,
    TypeOrmSessionRepository,
    ModuleClassTeachingCatalog,
    ModuleTeacherCatalog,
    { provide: TEACHER_CATALOG, useExisting: ModuleTeacherCatalog },
    {
      provide: AssignSessionTeacher,
      inject: [TEACHING_SESSION_REPOSITORY, TEACHER_CATALOG],
      useFactory: (repository: TeachingSessionRepository, teachers: TeacherCatalog) =>
        new AssignSessionTeacher(repository, teachers),
    },
    {
      provide: UnassignSessionTeacher,
      inject: [TEACHING_SESSION_REPOSITORY],
      useFactory: (repository: TeachingSessionRepository) =>
        new UnassignSessionTeacher(repository),
    },
    {
      provide: ListTeacherSessions,
      inject: [TEACHING_SESSION_REPOSITORY, TEACHER_CATALOG],
      useFactory: (repository: TeachingSessionRepository, teachers: TeacherCatalog) =>
        new ListTeacherSessions(repository, teachers),
    },
    UuidSessionIdGenerator,
    SettingsDurationPolicy,
    {
      provide: TEACHING_SESSION_REPOSITORY,
      useExisting: TypeOrmSessionRepository,
    },
    {
      provide: CLASS_TEACHING_CATALOG,
      useExisting: ModuleClassTeachingCatalog,
    },
    {
      provide: TEACHING_SESSION_ID_GENERATOR,
      useExisting: UuidSessionIdGenerator,
    },
    {
      provide: TEACHING_SESSION_DURATION_POLICY,
      useExisting: SettingsDurationPolicy,
    },
    {
      provide: ListClassSessions,
      inject: [TEACHING_SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new ListClassSessions(repository, teachingCatalog),
    },
    {
      provide: ListTeachingSessions,
      inject: [TEACHING_SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new ListTeachingSessions(repository, teachingCatalog),
    },
    {
      provide: GetTeachingHoursSummary,
      inject: [TEACHING_SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new GetTeachingHoursSummary(repository, teachingCatalog),
    },
    {
      provide: ScheduleSession,
      inject: [
        TEACHING_SESSION_REPOSITORY,
        CLASS_TEACHING_CATALOG,
        TEACHING_SESSION_ID_GENERATOR,
        TEACHING_SESSION_DURATION_POLICY,
        TEACHER_CATALOG,
      ],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
        idGenerator: TeachingSessionIdGenerator,
        durationPolicy: TeachingSessionDurationPolicy,
        teachers: TeacherCatalog,
      ) =>
        new ScheduleSession(
          repository,
          teachingCatalog,
          idGenerator,
          durationPolicy,
          teachers,
        ),
    },
    {
      provide: UpdateSession,
      inject: [
        TEACHING_SESSION_REPOSITORY,
        CLASS_TEACHING_CATALOG,
        TEACHING_SESSION_DURATION_POLICY,
      ],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
        durationPolicy: TeachingSessionDurationPolicy,
      ) => new UpdateSession(repository, teachingCatalog, durationPolicy),
    },
    {
      provide: CancelSession,
      inject: [TEACHING_SESSION_REPOSITORY],
      useFactory: (repository: TeachingSessionRepository) =>
        new CancelSession(repository),
    },
    SessionResolver,
  ],
  exports: [
    AssignSessionTeacher,
    UnassignSessionTeacher,
    ListTeacherSessions,
    ListClassSessions,
    ListTeachingSessions,
    GetTeachingHoursSummary,
    ScheduleSession,
    UpdateSession,
    CancelSession,
  ],
})
export class SessionsModule {
  constructor(registry: SettingsRegistry) {
    registry.register(TEACHING_SESSION_SETTINGS);
  }
}
