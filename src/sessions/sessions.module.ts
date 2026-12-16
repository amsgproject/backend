import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ClassesModule } from '../classes/classes.module';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { SettingsModule } from '../parametres/parametres.module';
import { SettingsRegistry } from '../parametres/registre-parametres';
import { ProgramsModule } from '../programs/programs.module';
import { User } from '../utilisateurs/entities/utilisateur.entity';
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

@Module({
  imports: [
    TypeOrmModule.forFeature([SessionOrmEntity, User]),
    ClassesModule,
    ProgramsModule,
    SettingsModule,
  ],
  providers: [
    PermissionsGuard,
    TypeOrmSessionRepository,
    ModuleClassTeachingCatalog,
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
      ],
      useFactory: (
        repository: TeachingSessionRepository,
        teachingCatalog: ClassTeachingCatalog,
        idGenerator: TeachingSessionIdGenerator,
        durationPolicy: TeachingSessionDurationPolicy,
      ) =>
        new ScheduleSession(
          repository,
          teachingCatalog,
          idGenerator,
          durationPolicy,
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
