import { Inject, UseGuards } from '@nestjs/common';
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
import { AddTeaching } from '../add-teaching';
import { CreateProgram } from '../create-program';
import { TeachingView } from '../curriculum';
import { DeleteProgram } from '../delete-program';
import { GetProgram } from '../get-program';
import { ListProgramsPage } from '../list-programs-page';
import { TeachingsBatchLoader } from '../program';
import { RemoveTeaching } from '../remove-teaching';
import { UpdateProgram } from '../update-program';
import { UpdateTeachingHours } from '../update-teaching-hours';
import {
  AddTeachingInput,
  CreateProgramInput,
  ProgramFilterInput,
  ProgramPageType,
  ProgramType,
  RemoveTeachingInput,
  TeachingType,
  UpdateProgramInput,
  UpdateTeachingHoursInput,
} from './program.graphql-types';

export const TEACHINGS_BATCH_LOADER = Symbol('TEACHINGS_BATCH_LOADER');

@Resolver(() => ProgramType)
@UseGuards(GardePermissions)
export class ProgramResolver {
  constructor(
    private readonly listProgramsPage: ListProgramsPage,
    private readonly getProgram: GetProgram,
    private readonly createProgram: CreateProgram,
    private readonly updateProgram: UpdateProgram,
    private readonly deleteProgram: DeleteProgram,
    private readonly addTeaching: AddTeaching,
    private readonly updateTeachingHours: UpdateTeachingHours,
    private readonly removeTeaching: RemoveTeaching,
    @Inject(TEACHINGS_BATCH_LOADER)
    private readonly teachingsBatchLoader: TeachingsBatchLoader,
  ) {}

  @Peut('read', 'Programme')
  @Query(() => ProgramPageType, {
    name: 'programs',
    description: 'Liste paginée des programmes pédagogiques',
  })
  async findPrograms(
    @Args('filter', { nullable: true })
    filter: ProgramFilterInput = new ProgramFilterInput(),
  ): Promise<ProgramPageType> {
    const page = await this.listProgramsPage.execute(
      filter.page,
      filter.taillePage,
    );
    return new ProgramPageType(page.elements, page.total);
  }

  @Peut('read', 'Programme')
  @Query(() => ProgramType, {
    name: 'program',
    description: 'Consulter un programme pédagogique par son identifiant',
  })
  async findProgram(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<ProgramType> {
    const program = await this.getProgram.execute(id);
    return new ProgramType(program);
  }

  @Peut('create', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'createProgram',
    description:
      'Créer un programme pédagogique avec ou sans maquette initiale',
  })
  async handleCreateProgram(
    @Args('input') input: CreateProgramInput,
  ): Promise<ProgramType> {
    const created = await this.createProgram.execute(
      input.title,
      input.toDescription(),
      input.toTeachings(),
    );
    return new ProgramType(created);
  }

  @Peut('update', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'updateProgram',
    description: "Modifier le libellé et la description d'un programme",
  })
  async handleUpdateProgram(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateProgramInput,
  ): Promise<ProgramType> {
    const updated = await this.updateProgram.execute(
      id,
      input.title,
      input.toDescription(),
    );
    return new ProgramType(updated);
  }

  @Peut('delete', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'deleteProgram',
    description: 'Suppression logique du programme et de sa maquette',
  })
  async handleDeleteProgram(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<ProgramType> {
    const deleted = await this.deleteProgram.execute(id);
    return new ProgramType(deleted);
  }

  @Peut('update', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'addProgramTeaching',
    description: 'Ajouter un enseignement à la maquette du programme',
  })
  async handleAddTeaching(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: AddTeachingInput,
  ): Promise<ProgramType> {
    const updated = await this.addTeaching.execute(
      id,
      input.courseId,
      input.annualHours,
    );
    return new ProgramType(updated);
  }

  @Peut('update', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'updateProgramTeachingHours',
    description: "Modifier le volume horaire annuel d'un enseignement",
  })
  async handleUpdateTeachingHours(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateTeachingHoursInput,
  ): Promise<ProgramType> {
    const updated = await this.updateTeachingHours.execute(
      id,
      input.courseId,
      input.annualHours,
    );
    return new ProgramType(updated);
  }

  @Peut('update', 'Programme')
  @Mutation(() => ProgramType, {
    name: 'removeProgramTeaching',
    description: 'Retirer un enseignement de la maquette du programme',
  })
  async handleRemoveTeaching(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: RemoveTeachingInput,
  ): Promise<ProgramType> {
    const updated = await this.removeTeaching.execute(id, input.courseId);
    return new ProgramType(updated);
  }

  @Peut('read', 'Programme')
  @ResolveField(() => [TeachingType], {
    name: 'teachings',
    description:
      'Enseignements de la maquette (chargés par lot via DataLoader)',
  })
  async resolveTeachings(
    @Parent() program: ProgramType,
    @Context() context: ContexteGraphql,
  ): Promise<ReadonlyArray<TeachingType>> {
    const loaded = await this.teachingsLoader(context).load(program.id);
    const views = loaded.length > 0 ? loaded : program.fallbackTeachings();
    return views.map((view) => new TeachingType(view));
  }

  private teachingsLoader(
    context: ContexteGraphql,
  ): DataLoader<string, ReadonlyArray<TeachingView>> {
    context.chargeurs ??= {};
    context.chargeurs['programTeachings'] ??= new DataLoader<
      string,
      ReadonlyArray<TeachingView>
    >(async (programIds) => {
      const teachingsByProgram =
        await this.teachingsBatchLoader.findTeachingsByProgramIds(programIds);
      return programIds.map(
        (programId) => teachingsByProgram.get(programId) ?? [],
      );
    });
    return context.chargeurs['programTeachings'] as DataLoader<
      string,
      ReadonlyArray<TeachingView>
    >;
  }
}
