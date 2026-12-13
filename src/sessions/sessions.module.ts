import { Module } from '@nestjs/common';
import { ClockingEntity } from '../pointages/pointage.entity';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassesModule } from '../classes/classes.module';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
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
import { ScheduleSession } from './schedule-session';
import {
  ClassTeachingCatalog,
  SessionIdGenerator,
  SessionRepository,
} from './session';
import { UpdateSession } from './update-session';

export const SESSION_REPOSITORY = Symbol('SESSION_REPOSITORY');
export const CLASS_TEACHING_CATALOG = Symbol('CLASS_TEACHING_CATALOG');
export const SESSION_ID_GENERATOR = Symbol('SESSION_ID_GENERATOR');
export const TEACHER_CATALOG = Symbol('TEACHER_CATALOG');

@Module({
  imports: [
    TypeOrmModule.forFeature([SessionOrmEntity, ClockingEntity]),
    ClassesModule,
    ProgramsModule,
    TeachersModule,
  ],
  providers: [
    PermissionsGuard,
    TypeOrmSessionRepository,
    ModuleClassTeachingCatalog,
    ModuleTeacherCatalog,
    { provide: TEACHER_CATALOG, useExisting: ModuleTeacherCatalog },
    {
      provide: AssignSessionTeacher,
      inject: [SESSION_REPOSITORY, TEACHER_CATALOG],
      useFactory: (repository: SessionRepository, teachers: TeacherCatalog) =>
        new AssignSessionTeacher(repository, teachers),
    },
    {
      provide: UnassignSessionTeacher,
      inject: [SESSION_REPOSITORY],
      useFactory: (repository: SessionRepository) =>
        new UnassignSessionTeacher(repository),
    },
    {
      provide: ListTeacherSessions,
      inject: [SESSION_REPOSITORY, TEACHER_CATALOG],
      useFactory: (repository: SessionRepository, teachers: TeacherCatalog) =>
        new ListTeacherSessions(repository, teachers),
    },
    UuidSessionIdGenerator,
    { provide: SESSION_REPOSITORY, useExisting: TypeOrmSessionRepository },
    {
      provide: CLASS_TEACHING_CATALOG,
      useExisting: ModuleClassTeachingCatalog,
    },
    { provide: SESSION_ID_GENERATOR, useExisting: UuidSessionIdGenerator },
    {
      provide: ListClassSessions,
      inject: [SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new ListClassSessions(repository, teachingCatalog),
    },
    {
      provide: ListTeachingSessions,
      inject: [SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new ListTeachingSessions(repository, teachingCatalog),
    },
    {
      provide: GetTeachingHoursSummary,
      inject: [SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new GetTeachingHoursSummary(repository, teachingCatalog),
    },
    {
      provide: ScheduleSession,
      inject: [
        SESSION_REPOSITORY,
        CLASS_TEACHING_CATALOG,
        SESSION_ID_GENERATOR,
        TEACHER_CATALOG,
      ],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
        idGenerator: SessionIdGenerator,
        teachers: TeacherCatalog,
      ) =>
        new ScheduleSession(repository, teachingCatalog, idGenerator, teachers),
    },
    {
      provide: UpdateSession,
      inject: [SESSION_REPOSITORY, CLASS_TEACHING_CATALOG],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
      ) => new UpdateSession(repository, teachingCatalog),
    },
    {
      provide: CancelSession,
      inject: [SESSION_REPOSITORY],
      useFactory: (repository: SessionRepository) =>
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
export class SessionsModule {}
