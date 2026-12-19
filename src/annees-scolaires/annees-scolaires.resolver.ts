import { UseGuards } from '@nestjs/common';
import { Args, ID, Mutation, Query, Resolver } from '@nestjs/graphql';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Can } from '../commun/auth/peut.decorateur';
import { AcademicYearsService } from './annees-scolaires.service';
import { AcademicYear } from './entities/annee-scolaire.entity';
import { CreateAcademicYearInput } from './dto/annee-scolaire.dto';

@Resolver(() => AcademicYear)
@UseGuards(PermissionsGuard)
export class AcademicYearsResolver {
  constructor(private readonly service: AcademicYearsService) {}

  @Can('read', 'AcademicYear')
  @Query(() => [AcademicYear], { name: 'academicYears' })
  findAll(): Promise<AcademicYear[]> { return this.service.findAll(); }

  @Can('read', 'AcademicYear')
  @Query(() => AcademicYear, { name: 'activeAcademicYear', nullable: true })
  getActive(): Promise<AcademicYear> { return this.service.getActive(); }

  @Can('create', 'AcademicYear')
  @Mutation(() => AcademicYear)
  createAcademicYear(@Args('input') input: CreateAcademicYearInput): Promise<AcademicYear> {
    return this.service.create(input);
  }

  @Can('update', 'AcademicYear')
  @Mutation(() => AcademicYear, { description: "Rend cette année active et désactive l'ancienne" })
  setActiveAcademicYear(@Args('id', { type: () => ID }) id: string): Promise<AcademicYear> {
    return this.service.setActive(id);
  }

  @Can('delete', 'AcademicYear')
  @Mutation(() => Boolean)
  async deleteAcademicYear(@Args('id', { type: () => ID }) id: string): Promise<boolean> {
    await this.service.delete(id);
    return true;
  }
}
