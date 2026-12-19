import { UseGuards } from '@nestjs/common';
import { Args, Mutation, Query, Resolver } from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import { CurrentUser } from '../commun/auth/utilisateur-courant.decorateur';
import { AuthenticatedUser } from '../commun/auth/utilisateur-authentifie';
import { RolesGuard } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { LIMITS } from '../commun/debit/limites';
import {
  ClockInInput,
  ClockingType,
  ClockingDetailType,
  ClockInResult,
  ClockingsPage,
  ClockingsFilterInput,
  ClockingsAdminFilterInput,
} from './pointage.graphql-types';
import { ClockingService } from './pointage.service';

@Resolver(() => ClockingType)
@UseGuards(RolesGuard)
@Roles(Role.TEACHER)
export class ClockingResolver {
  constructor(private readonly clocking: ClockingService) {}

  @Throttle(LIMITS.scanQr)
  @Mutation(() => ClockInResult, {
    name: 'clockIn',
    description: 'Pointer son arrivée en scannant le QR de la borne',
  })
  clockIn(
    @CurrentUser() user: AuthenticatedUser,
    @Args('input') input: ClockInInput,
  ): Promise<ClockInResult> {
    return this.clocking.clockIn(user.id, input.content);
  }

  @Query(() => ClockingsPage, { name: 'myClockings' })
  myClockings(
    @CurrentUser() user: AuthenticatedUser,
    @Args('filter', { defaultValue: {} }) filter: ClockingsFilterInput,
  ): Promise<ClockingsPage> {
    return this.clocking.listMine(user.id, filter.page, filter.pageSize);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Query(() => [ClockingDetailType], {
    name: 'clockings',
    description: 'Liste des pointages sur une période (admin/manager)',
  })
  adminClockings(
    @Args('filter') filter: ClockingsAdminFilterInput,
  ): Promise<ClockingDetailType[]> {
    return this.clocking.listAll(filter.fromDate, filter.toDate, filter.teacherId);
  }
}
