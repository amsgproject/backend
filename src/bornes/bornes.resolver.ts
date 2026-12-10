import { UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Public } from '../commun/auth/decorateurs-acces';
import { GardeRoles } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { LIMITES } from '../commun/debit/limites';
import { BornesService } from './bornes.service';
import {
  AppairerBorneInput,
  BorneAvecCodeAppairage,
  CreerBorneInput,
  FiltreBornesInput,
  PageBornes,
  ResultatAppairage,
} from './dto/bornes.dto';
import { Borne } from './entities/borne.entity';
import { Throttle } from '@nestjs/throttler';

@Resolver(() => Borne)
@UseGuards(GardeRoles)
@Roles(Role.ADMIN)
export class BornesResolver {
  constructor(private readonly bornes: BornesService) {}

  @Mutation(() => BorneAvecCodeAppairage, {
    description:
      "Créer une borne ; le code d'appairage est affiché une seule fois",
  })
  creerBorne(
    @Args('entree') entree: CreerBorneInput,
  ): Promise<BorneAvecCodeAppairage> {
    return this.bornes.creer(entree);
  }

  @Query(() => PageBornes, { name: 'bornes' })
  lister(
    @Args('filtre', { nullable: true })
    filtre: FiltreBornesInput = new FiltreBornesInput(),
  ): Promise<PageBornes> {
    return this.bornes.lister(filtre);
  }

  @Query(() => Borne, { name: 'borne' })
  trouver(@Args('id', { type: () => ID }) id: string): Promise<Borne> {
    return this.bornes.trouver(id);
  }

  @Mutation(() => BorneAvecCodeAppairage, {
    description: "Nouveau code d'appairage : l'appareil actuel perd son accès",
  })
  regenererCodeAppairage(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<BorneAvecCodeAppairage> {
    return this.bornes.regenererCodeAppairage(id);
  }

  @Mutation(() => Borne)
  revoquerBorne(@Args('id', { type: () => ID }) id: string): Promise<Borne> {
    return this.bornes.revoquer(id);
  }

  @Mutation(() => Borne, {
    description: 'Suppression logique : la borne est aussi révoquée',
  })
  supprimerBorne(@Args('id', { type: () => ID }) id: string): Promise<Borne> {
    return this.bornes.supprimer(id);
  }

  @ResolveField(() => String, {
    nullable: true,
    description:
      "Code d'appairage en attente, sans date d'expiration, réservé à l'admin ; null une fois utilisé ou si la borne est révoquée",
  })
  codeAppairage(@Parent() borne: Borne): Promise<string | null> {
    return this.bornes.consulterCodeAppairage(borne);
  }

  @ResolveField(() => Boolean, {
    description: 'Activité dans les 2 dernières minutes',
  })
  enLigne(@Parent() borne: Borne): boolean {
    return this.bornes.estEnLigne(borne);
  }
}

/** Publique : c'est l'appareil lui-même, sans utilisateur, qui s'appaire avec le code (tentatives limitées, RG-B02). */
@Resolver()
export class AppairageBorneResolver {
  constructor(private readonly bornes: BornesService) {}

  @Public()
  @Throttle(LIMITES.appairerBorne)
  @Mutation(() => ResultatAppairage, {
    description: "Échange un code d'appairage contre un jeton d'appareil",
  })
  appairerBorne(
    @Args('entree') entree: AppairerBorneInput,
  ): Promise<ResultatAppairage> {
    return this.bornes.appairer(entree);
  }
}
