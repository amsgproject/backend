import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassesModule } from '../classes/classes.module';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { ProgramsModule } from '../programs/programs.module';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([SessionOrmEntity]),
    ClassesModule,
    ProgramsModule,
  ],
  providers: [
    PermissionsGuard,
    TypeOrmSessionRepository,
    ModuleClassTeachingCatalog,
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
      ],
      useFactory: (
        repository: SessionRepository,
        teachingCatalog: ClassTeachingCatalog,
        idGenerator: SessionIdGenerator,
      ) => new ScheduleSession(repository, teachingCatalog, idGenerator),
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
    ListClassSessions,
    ListTeachingSessions,
    GetTeachingHoursSummary,
    ScheduleSession,
    UpdateSession,
    CancelSession,
  ],
})
export class SessionsModule {}
