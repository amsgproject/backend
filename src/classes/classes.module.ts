import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { ProgramsModule } from '../programs/programs.module';
import { AssignProgram } from './assign-program';
import { ProgramCatalog } from './assigned-program';
import { CreateSchoolClass } from './create-school-class';
import { DeleteSchoolClass } from './delete-school-class';
import { GetClassProgram } from './get-class-program';
import { GetSchoolClass } from './get-school-class';
import { SchoolClassResolver } from './graphql/school-class.resolver';
import { ListClassesByProgram } from './list-classes-by-program';
import { ListSchoolClassesPage } from './list-school-classes-page';
import { GetProgramCatalog } from './persistence/get-program-catalog';
import { SchoolClassOrmEntity } from './persistence/school-class.orm-entity';
import { TypeOrmSchoolClassRepository } from './persistence/typeorm-school-class-repository';
import { UuidClassIdGenerator } from './persistence/uuid-class-id-generator';
import { ClassIdGenerator, SchoolClassRepository } from './school-class';
import { UnassignProgram } from './unassign-program';
import { UpdateSchoolClass } from './update-school-class';

export const SCHOOL_CLASS_REPOSITORY = Symbol('SCHOOL_CLASS_REPOSITORY');
export const CLASS_ID_GENERATOR = Symbol('CLASS_ID_GENERATOR');
export const PROGRAM_CATALOG = Symbol('PROGRAM_CATALOG');

@Module({
  imports: [TypeOrmModule.forFeature([SchoolClassOrmEntity]), ProgramsModule],
  providers: [
    PermissionsGuard,
    TypeOrmSchoolClassRepository,
    UuidClassIdGenerator,
    GetProgramCatalog,
    {
      provide: SCHOOL_CLASS_REPOSITORY,
      useExisting: TypeOrmSchoolClassRepository,
    },
    { provide: CLASS_ID_GENERATOR, useExisting: UuidClassIdGenerator },
    { provide: PROGRAM_CATALOG, useExisting: GetProgramCatalog },
    {
      provide: ListSchoolClassesPage,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new ListSchoolClassesPage(repository),
    },
    {
      provide: GetSchoolClass,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new GetSchoolClass(repository),
    },
    {
      provide: CreateSchoolClass,
      inject: [SCHOOL_CLASS_REPOSITORY, CLASS_ID_GENERATOR],
      useFactory: (
        repository: SchoolClassRepository,
        idGenerator: ClassIdGenerator,
      ) => new CreateSchoolClass(repository, idGenerator),
    },
    {
      provide: UpdateSchoolClass,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new UpdateSchoolClass(repository),
    },
    {
      provide: DeleteSchoolClass,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new DeleteSchoolClass(repository),
    },
    {
      provide: GetClassProgram,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new GetClassProgram(repository),
    },
    {
      provide: AssignProgram,
      inject: [SCHOOL_CLASS_REPOSITORY, PROGRAM_CATALOG],
      useFactory: (
        repository: SchoolClassRepository,
        programs: ProgramCatalog,
      ) => new AssignProgram(repository, programs),
    },
    {
      provide: UnassignProgram,
      inject: [SCHOOL_CLASS_REPOSITORY],
      useFactory: (repository: SchoolClassRepository) =>
        new UnassignProgram(repository),
    },
    {
      provide: ListClassesByProgram,
      inject: [SCHOOL_CLASS_REPOSITORY, PROGRAM_CATALOG],
      useFactory: (
        repository: SchoolClassRepository,
        programs: ProgramCatalog,
      ) => new ListClassesByProgram(repository, programs),
    },
    SchoolClassResolver,
  ],
  exports: [
    ListSchoolClassesPage,
    GetSchoolClass,
    CreateSchoolClass,
    UpdateSchoolClass,
    DeleteSchoolClass,
    GetClassProgram,
    AssignProgram,
    UnassignProgram,
    ListClassesByProgram,
  ],
})
export class ClassesModule {}
