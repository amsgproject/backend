import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Course } from '../courses/entities/course.entity';
import { AddTeaching } from './add-teaching';
import { CreateProgram } from './create-program';
import { CourseCatalog } from './curriculum';
import { DeleteProgram } from './delete-program';
import { GetProgram } from './get-program';
import {
  ProgramResolver,
  TEACHINGS_BATCH_LOADER,
} from './graphql/program.resolver';
import { ListPrograms } from './list-programs';
import { ListProgramsPage } from './list-programs-page';
import {
  ProgramOrmEntity,
  TeachingOrmEntity,
} from './persistence/program.orm-entity';
import { TypeOrmCourseCatalog } from './persistence/typeorm-course-catalog';
import { TypeOrmProgramRepository } from './persistence/typeorm-program-repository';
import { UuidIdGenerator } from './persistence/uuid-id-generator';
import { IdGenerator, ProgramRepository } from './program';
import { RemoveTeaching } from './remove-teaching';
import { UpdateProgram } from './update-program';
import { UpdateTeachingHours } from './update-teaching-hours';

export const PROGRAM_REPOSITORY = Symbol('PROGRAM_REPOSITORY');
export const COURSE_CATALOG = Symbol('COURSE_CATALOG');
export const ID_GENERATOR = Symbol('ID_GENERATOR');

@Module({
  imports: [
    TypeOrmModule.forFeature([ProgramOrmEntity, TeachingOrmEntity, Course]),
  ],
  // eslint-disable-next-line @typescript-eslint/ban-ts-comment
  // @ts-ignore TS2589: TypeORM deep generic instantiation – pre-existing issue
  providers: [
    PermissionsGuard,
    TypeOrmProgramRepository,
    TypeOrmCourseCatalog,
    UuidIdGenerator,
    { provide: PROGRAM_REPOSITORY, useExisting: TypeOrmProgramRepository },
    { provide: TEACHINGS_BATCH_LOADER, useExisting: TypeOrmProgramRepository },
    { provide: COURSE_CATALOG, useExisting: TypeOrmCourseCatalog },
    { provide: ID_GENERATOR, useExisting: UuidIdGenerator },
    {
      provide: ListPrograms,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new ListPrograms(repository),
    },
    {
      provide: ListProgramsPage,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new ListProgramsPage(repository),
    },
    {
      provide: GetProgram,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) => new GetProgram(repository),
    },
    {
      provide: CreateProgram,
      inject: [PROGRAM_REPOSITORY, COURSE_CATALOG, ID_GENERATOR],
      useFactory: (
        repository: ProgramRepository,
        courseCatalog: CourseCatalog,
        idGenerator: IdGenerator,
      ) => new CreateProgram(repository, courseCatalog, idGenerator),
    },
    {
      provide: UpdateProgram,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new UpdateProgram(repository),
    },
    {
      provide: DeleteProgram,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new DeleteProgram(repository),
    },
    {
      provide: AddTeaching,
      inject: [PROGRAM_REPOSITORY, COURSE_CATALOG],
      useFactory: (
        repository: ProgramRepository,
        courseCatalog: CourseCatalog,
      ) => new AddTeaching(repository, courseCatalog),
    },
    {
      provide: UpdateTeachingHours,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new UpdateTeachingHours(repository),
    },
    {
      provide: RemoveTeaching,
      inject: [PROGRAM_REPOSITORY],
      useFactory: (repository: ProgramRepository) =>
        new RemoveTeaching(repository),
    },
    ProgramResolver,
  ],
  exports: [
    ListPrograms,
    ListProgramsPage,
    GetProgram,
    CreateProgram,
    UpdateProgram,
    DeleteProgram,
    AddTeaching,
    UpdateTeachingHours,
    RemoveTeaching,
  ],
})
export class ProgramsModule {}
