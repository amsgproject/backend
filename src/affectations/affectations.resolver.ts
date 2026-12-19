import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Can } from '../commun/auth/peut.decorateur';
import { AffectationsService } from './affectations.service';
import { Affectation } from './entities/affectation.entity';
import {
  AffectationsFilterInput,
  CreateAffectationInput,
  UpdateAffectationInput,
} from './dto/affectation.dto';

@Resolver(() => Affectation)
@UseGuards(PermissionsGuard)
export class AffectationsResolver {
  constructor(private readonly service: AffectationsService) {}

  @Can('read', 'Assignment')
  @Query(() => [Affectation], { name: 'affectations' })
  findAll(
    @Args('filter', { nullable: true }) filter?: AffectationsFilterInput,
  ): Promise<Affectation[]> {
    return this.service.findAll(filter?.academicYearId);
  }

  @Can('read', 'Assignment')
  @Query(() => [Affectation], {
    name: 'affectationsByTeacher',
    description: 'Planning hebdomadaire par professeur',
  })
  findByTeacher(
    @Args('teacherId', { type: () => ID }) teacherId: string,
    @Args('academicYearId', { type: () => ID }) academicYearId: string,
  ): Promise<Affectation[]> {
    return this.service.findByTeacher(teacherId, academicYearId);
  }

  @Can('create', 'Assignment')
  @Mutation(() => Affectation, { description: 'Créer une affectation (admin uniquement)' })
  createAffectation(
    @Args('input') input: CreateAffectationInput,
  ): Promise<Affectation> {
    return this.service.create(input);
  }

  @Can('update', 'Assignment')
  @Mutation(() => Affectation)
  updateAffectation(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateAffectationInput,
  ): Promise<Affectation> {
    return this.service.update(id, input);
  }

  @Can('delete', 'Assignment')
  @Mutation(() => Boolean)
  async deleteAffectation(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<boolean> {
    await this.service.delete(id);
    return true;
  }
}
