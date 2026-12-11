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
import { RolesGuard } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { LIMITS } from '../commun/debit/limites';
import { TerminalsService } from './bornes.service';
import {
  CheckTerminalQrInput,
  PairTerminalInput,
  TerminalWithPairingCode,
  CreateTerminalInput,
  TerminalFilterInput,
  TerminalsPage,
  TerminalQr,
  TerminalQrCheck,
  PairingResult,
} from './dto/bornes.dto';
import { Terminal } from './entities/borne.entity';
import { Throttle } from '@nestjs/throttler';
import type { GraphqlContext } from '../authentification/cookies';
import { TerminalConfiguration } from './configuration-borne';
import {
  clearTerminalCookie,
  readTerminalCookie,
  setTerminalCookie,
} from './cookie-borne';

@Resolver(() => Terminal)
@UseGuards(RolesGuard)
@Roles(Role.ADMIN)
export class TerminalsResolver {
  constructor(private readonly terminals: TerminalsService) {}

  @Mutation(() => TerminalWithPairingCode, {
    description:
      "Créer une borne ; son code d'appairage reste consultable par l'admin",
  })
  createTerminal(
    @Args('input') input: CreateTerminalInput,
  ): Promise<TerminalWithPairingCode> {
    return this.terminals.create(input);
  }

  @Query(() => TerminalsPage, { name: 'terminals' })
  list(
    @Args('filter', { nullable: true })
    filter: TerminalFilterInput = new TerminalFilterInput(),
  ): Promise<TerminalsPage> {
    return this.terminals.list(filter);
  }

  @Query(() => Terminal, { name: 'terminal' })
  find(@Args('id', { type: () => ID }) id: string): Promise<Terminal> {
    return this.terminals.find(id);
  }

  @Mutation(() => TerminalWithPairingCode, {
    description: "Nouveau code d'appairage : l'appareil actuel perd son accès",
  })
  regeneratePairingCode(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<TerminalWithPairingCode> {
    return this.terminals.regeneratePairingCode(id);
  }

  @Mutation(() => Terminal, {
    description:
      'Déconnecte la borne tout de suite ; son code reste valable pour la reconnecter',
  })
  disconnectTerminal(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Terminal> {
    return this.terminals.disconnect(id);
  }

  @Mutation(() => Terminal, {
    description: 'Désactive définitivement la borne et efface son code',
  })
  revokeTerminal(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Terminal> {
    return this.terminals.revoke(id);
  }

  @Mutation(() => Terminal, {
    description: 'Suppression logique : la borne est aussi révoquée',
  })
  deleteTerminal(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Terminal> {
    return this.terminals.delete(id);
  }

  @ResolveField(() => String, {
    nullable: true,
    description:
      "Code d'appairage, sans date d'expiration, réservé à l'admin ; null si la borne est révoquée",
  })
  pairingCode(@Parent() terminal: Terminal): Promise<string | null> {
    return this.terminals.readPairingCode(terminal);
  }

  @ResolveField(() => Boolean, {
    description: 'Activité dans les 2 dernières minutes',
  })
  online(@Parent() terminal: Terminal): boolean {
    return this.terminals.isOnline(terminal);
  }
}

/** Le professeur scanne le QR de la borne avec son téléphone. Le pointage sera branché ici. */
@Resolver()
@UseGuards(RolesGuard)
@Roles(Role.TEACHER, Role.ADMIN)
export class TerminalScanResolver {
  constructor(private readonly terminals: TerminalsService) {}

  @Throttle(LIMITS.scanQr)
  @Query(() => TerminalQrCheck, {
    description:
      "Vérifie un QR scanné et renvoie la borne reconnue ; TERMINAL_QR_INVALID si le QR est falsifié, expiré ou d'une borne désactivée",
  })
  checkTerminalQr(
    @Args('input') input: CheckTerminalQrInput,
  ): Promise<TerminalQrCheck> {
    return this.terminals.checkQr(input.content);
  }
}

/** Publiques : c'est l'appareil lui-même, sans utilisateur, qui s'appaire puis s'identifie par son cookie. */
@Resolver()
export class TerminalDeviceResolver {
  constructor(
    private readonly terminals: TerminalsService,
    private readonly configuration: TerminalConfiguration,
  ) {}

  @Public()
  @Throttle(LIMITS.pairTerminal)
  @Mutation(() => PairingResult, {
    description:
      "Échange un code d'appairage contre une session d'appareil (cookie HttpOnly)",
  })
  async pairTerminal(
    @Args('input') input: PairTerminalInput,
    @Context() context: GraphqlContext,
  ): Promise<PairingResult> {
    const { terminal, deviceToken } = await this.terminals.pair(input);
    setTerminalCookie(context.res, deviceToken, this.configuration);
    return {
      terminal,
      sessionExpiresAt: terminal.tokenExpiresAt as Date,
    };
  }

  @Public()
  @Throttle(LIMITS.qrTerminal)
  @Query(() => TerminalQr, {
    description:
      'QR courant de la borne, identifiée par son cookie ; TERMINAL_SESSION_INVALID si la session a expiré ou si la borne est révoquée',
  })
  async qrTerminal(@Context() context: GraphqlContext): Promise<TerminalQr> {
    try {
      const terminal = await this.terminals.authenticateDevice(
        readTerminalCookie(context.req),
      );
      return await this.terminals.emitQr(terminal);
    } catch (error) {
      clearTerminalCookie(context.res, this.configuration);
      throw error;
    }
  }
}
