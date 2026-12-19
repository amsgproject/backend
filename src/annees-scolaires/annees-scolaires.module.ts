import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { AcademicYear } from './entities/annee-scolaire.entity';
import { AcademicYearsRepository } from './annees-scolaires.repository';
import { AcademicYearsService } from './annees-scolaires.service';
import { AcademicYearsResolver } from './annees-scolaires.resolver';

@Module({
  imports: [TypeOrmModule.forFeature([AcademicYear])],
  providers: [AcademicYearsRepository, AcademicYearsService, AcademicYearsResolver],
  exports: [AcademicYearsService],
})
export class AcademicYearsModule {}
