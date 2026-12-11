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
  QrBorne,
  ResultatAppairage,
} from './dto/bornes.dto';
import { Borne } from './entities/borne.entity';
import { Throttle } from '@nestjs/throttler';
import type { ContexteGraphql } from '../authentification/cookies';
import { ConfigurationBorne } from './configuration-borne';
import {
  effacerCookieBorne,
  lireCookieBorne,
  poserCookieBorne,
} from './cookie-borne';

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

/** Publiques : c'est l'appareil lui-même, sans utilisateur, qui s'appaire puis s'identifie par son cookie. */
@Resolver()
export class AppareilBorneResolver {
  constructor(
    private readonly bornes: BornesService,
    private readonly configuration: ConfigurationBorne,
  ) {}

  @Public()
  @Throttle(LIMITES.appairerBorne)
  @Mutation(() => ResultatAppairage, {
    description:
      "Échange un code d'appairage contre une session d'appareil (cookie HttpOnly)",
  })
  async appairerBorne(
    @Args('entree') entree: AppairerBorneInput,
    @Context() contexte: ContexteGraphql,
  ): Promise<ResultatAppairage> {
    const { borne, jetonAppareil } = await this.bornes.appairer(entree);
    poserCookieBorne(contexte.res, jetonAppareil, this.configuration);
    return {
      borne,
      sessionExpireLe: borne.jetonExpireLe as Date,
    };
  }

  @Public()
  @Throttle(LIMITES.qrBorne)
  @Query(() => QrBorne, {
    description:
      'QR courant de la borne, identifiée par son cookie ; SESSION_BORNE_INVALIDE si la session a expiré ou si la borne est révoquée',
  })
  async qrBorne(@Context() contexte: ContexteGraphql): Promise<QrBorne> {
    try {
      const borne = await this.bornes.authentifierAppareil(
        lireCookieBorne(contexte.req),
      );
      return this.bornes.emettreQr(borne);
    } catch (erreur) {
      effacerCookieBorne(contexte.res, this.configuration);
      throw erreur;
    }
  }
}
