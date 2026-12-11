import { UseGuards } from '@nestjs/common';
import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import * as DataLoader from 'dataloader';
import { ContexteGraphql } from '../../authentification/cookies';
import { GardePermissions } from '../../commun/auth/garde-permissions';
import { Peut } from '../../commun/auth/peut.decorateur';
import { GetProgram } from '../../programs/get-program';
import { ProgramType } from '../../programs/graphql/program.graphql-types';
import { Program } from '../../programs/program';
import { AssignProgram } from '../assign-program';
import { CreateSchoolClass } from '../create-school-class';
import { DeleteSchoolClass } from '../delete-school-class';
import { GetSchoolClass } from '../get-school-class';
import { ListClassesByProgram } from '../list-classes-by-program';
import { ListSchoolClassesPage } from '../list-school-classes-page';
import { UnassignProgram } from '../unassign-program';
import { UpdateSchoolClass } from '../update-school-class';
import {
  AssignProgramInput,
  CreateSchoolClassInput,
  SchoolClassFilterInput,
  SchoolClassPageType,
  SchoolClassType,
  UpdateSchoolClassInput,
} from './school-class.graphql-types';

@Resolver(() => SchoolClassType)
@UseGuards(GardePermissions)
export class SchoolClassResolver {
  constructor(
    private readonly listSchoolClassesPage: ListSchoolClassesPage,
    private readonly getSchoolClass: GetSchoolClass,
    private readonly createSchoolClass: CreateSchoolClass,
    private readonly updateSchoolClass: UpdateSchoolClass,
    private readonly deleteSchoolClass: DeleteSchoolClass,
    private readonly assignProgram: AssignProgram,
    private readonly unassignProgram: UnassignProgram,
    private readonly listClassesByProgram: ListClassesByProgram,
    private readonly getProgram: GetProgram,
  ) {}

  @Peut('read', 'Classe')
  @Query(() => SchoolClassPageType, {
    name: 'schoolClasses',
    description: 'Liste paginée des classes',
  })
  async findClasses(
    @Args('filter', { nullable: true })
    filter: SchoolClassFilterInput = new SchoolClassFilterInput(),
  ): Promise<SchoolClassPageType> {
    const page = await this.listSchoolClassesPage.execute(
      filter.page,
      filter.taillePage,
    );
    return new SchoolClassPageType(page.elements, page.total);
  }

  @Peut('read', 'Classe')
  @Query(() => SchoolClassType, {
    name: 'schoolClass',
    description: 'Consulter une classe par son identifiant',
  })
  async findClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<SchoolClassType> {
    const schoolClass = await this.getSchoolClass.execute(id);
    return new SchoolClassType(schoolClass);
  }

  @Peut('read', 'Classe')
  @Query(() => SchoolClassPageType, {
    name: 'classesByProgram',
    description: 'Liste paginée des classes actives qui suivent un programme',
  })
  async findClassesByProgram(
    @Args('programId', { type: () => ID }) programId: string,
    @Args('filter', { nullable: true })
    filter: SchoolClassFilterInput = new SchoolClassFilterInput(),
  ): Promise<SchoolClassPageType> {
    const page = await this.listClassesByProgram.execute(
      programId,
      filter.page,
      filter.taillePage,
    );
    return new SchoolClassPageType(page.elements, page.total);
  }

  @Peut('create', 'Classe')
  @Mutation(() => SchoolClassType, {
    name: 'createSchoolClass',
    description: 'Créer une nouvelle classe',
  })
  async handleCreateClass(
    @Args('input') input: CreateSchoolClassInput,
  ): Promise<SchoolClassType> {
    const created = await this.createSchoolClass.execute(
      input.name,
      input.toDescription(),
    );
    return new SchoolClassType(created);
  }

  @Peut('update', 'Classe')
  @Mutation(() => SchoolClassType, {
    name: 'updateSchoolClass',
    description: "Modifier le nom et la description d'une classe",
  })
  async handleUpdateClass(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateSchoolClassInput,
  ): Promise<SchoolClassType> {
    const updated = await this.updateSchoolClass.execute(
      id,
      input.name,
      input.toDescription(),
    );
    return new SchoolClassType(updated);
  }

  @Peut('update', 'Classe')
  @Mutation(() => SchoolClassType, {
    name: 'assignProgramToClass',
    description:
      'Attribuer un programme à une classe (rejeté si elle en suit déjà un)',
  })
  async handleAssignProgram(
    @Args('input') input: AssignProgramInput,
  ): Promise<SchoolClassType> {
    const assigned = await this.assignProgram.execute(
      input.classId,
      input.programId,
    );
    return new SchoolClassType(assigned);
  }

  @Peut('update', 'Classe')
  @Mutation(() => SchoolClassType, {
    name: 'unassignProgramFromClass',
    description: 'Retirer le programme suivi par une classe',
  })
  async handleUnassignProgram(
    @Args('classId', { type: () => ID }) classId: string,
  ): Promise<SchoolClassType> {
    const unassigned = await this.unassignProgram.execute(classId);
    return new SchoolClassType(unassigned);
  }

  @Peut('delete', 'Classe')
  @Mutation(() => SchoolClassType, {
    name: 'deleteSchoolClass',
    description: 'Suppression logique de la classe',
  })
  async handleDeleteClass(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<SchoolClassType> {
    const deleted = await this.deleteSchoolClass.execute(id);
    return new SchoolClassType(deleted);
  }

  @ResolveField('program', () => ProgramType, {
    nullable: true,
    description: 'Programme suivi par la classe (absent si aucun programme)',
  })
  async resolveProgram(
    @Parent() schoolClass: SchoolClassType,
    @Context() context: ContexteGraphql,
  ): Promise<ProgramType | undefined> {
    if (schoolClass.assignedProgramId === undefined) {
      return undefined;
    }
    const program = await this.programsLoader(context).load(
      schoolClass.assignedProgramId,
    );
    return new ProgramType(program);
  }

  /**
   * Un programme n'est chargé qu'une fois par requête GraphQL,
   * quel que soit le nombre de classes qui le suivent.
   */
  private programsLoader(
    context: ContexteGraphql,
  ): DataLoader<string, Program> {
    context.chargeurs ??= {};
    context.chargeurs['classPrograms'] ??= new DataLoader<string, Program>(
      (programIds) =>
        Promise.all(
          programIds.map((programId) => this.getProgram.execute(programId)),
        ),
    );
    return context.chargeurs['classPrograms'] as DataLoader<string, Program>;
  }
}
