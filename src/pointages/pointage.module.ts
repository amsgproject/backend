import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { TerminalsModule } from '../bornes/bornes.module';
import { SettingsModule } from '../parametres/parametres.module';
import { TeachersModule } from '../professeurs/professeurs.module';
import { AffectationsModule } from '../affectations/affectations.module';
import { AcademicYearsModule } from '../annees-scolaires/annees-scolaires.module';
import { AffectationsRepository } from '../affectations/affectations.repository';
import { ClockingResolver } from './pointage.resolver';
import { ClockingService } from './pointage.service';
import { Clocking } from './clocking.entity';
import { ClockingRepository } from './clocking.repository';
import { ClockingGateway } from './clocking.gateway';

@Module({
  imports: [
    TypeOrmModule.forFeature([Clocking]),
    TerminalsModule,
    TeachersModule,
    SettingsModule,
    AffectationsModule,
    AcademicYearsModule,
  ],
  providers: [
    ClockingService,
    ClockingResolver,
    ClockingRepository,
    ClockingGateway,
    AffectationsRepository,
  ],
  exports: [ClockingService],
})
export class ClockingModule {}
