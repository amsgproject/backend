import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { CoursesModule } from '../courses/courses.module';
import { Clocking } from '../pointages/clocking.entity';
import { ClockingRepository } from '../pointages/clocking.repository';
import { TeachersModule } from '../professeurs/professeurs.module';
import { BillingService } from './facturation.service';
import { BillingResolver } from './facturation.resolver';
import { BillingController } from './facturation.controller';

@Module({
  imports: [
    TypeOrmModule.forFeature([Clocking]),
    CoursesModule,
    TeachersModule,
  ],
  providers: [BillingService, BillingResolver, ClockingRepository],
  controllers: [BillingController],
})
export class BillingModule {}
