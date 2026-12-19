import { UseGuards } from '@nestjs/common';
import { Args, Query, Resolver } from '@nestjs/graphql';
import { PermissionsGuard } from '../commun/auth/garde-permissions';
import { Can } from '../commun/auth/peut.decorateur';
import { BillingService } from './facturation.service';
import {
  BillingFilterInput,
  TeacherBillingSummaryType,
} from './facturation.graphql-types';

@Resolver()
@UseGuards(PermissionsGuard)
export class BillingResolver {
  constructor(private readonly billing: BillingService) {}

  @Can('read', 'Invoice')
  @Query(() => [TeacherBillingSummaryType], {
    name: 'billing',
    description: 'Récapitulatif de facturation sur une période (admin/gestionnaire)',
  })
  async getBilling(@Args('filter') filter: BillingFilterInput): Promise<TeacherBillingSummaryType[]> {
    if (filter.teacherId) {
      const summary = await this.billing.computeForTeacher(
        filter.teacherId,
        filter.fromDate,
        filter.toDate,
      );
      return [summary];
    }
    return this.billing.computeAll(filter.fromDate, filter.toDate);
  }
}
