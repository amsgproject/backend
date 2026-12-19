import { Injectable, OnModuleInit } from '@nestjs/common';
import { Clock } from '../commun/temps/horloge';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { AcademicYearsRepository } from './annees-scolaires.repository';
import { AcademicYear } from './entities/annee-scolaire.entity';
import { CreateAcademicYearInput } from './dto/annee-scolaire.dto';

@Injectable()
export class AcademicYearsService implements OnModuleInit {
  constructor(
    private readonly years: AcademicYearsRepository,
    private readonly clock: Clock,
  ) {}

  async onModuleInit(): Promise<void> {
    const existing = await this.years.findActive();
    if (!existing) await this.ensureCurrentYearExists();
  }

  private async ensureCurrentYearExists(): Promise<void> {
    const now = this.clock.now();
    const computed = this.computeCurrentYear(now);
    let year = await this.years.findByLabel(computed.label);
    if (!year) {
      year = this.years.create({ ...computed, isActive: false });
      year = await this.years.save(year);
    }
    if (!year.isActive) {
      year.isActive = true;
      await this.years.save(year);
    }
  }

  computeCurrentYear(now: Date): { label: string; startDate: string; endDate: string } {
    const month = now.getMonth() + 1;
    const year = now.getFullYear();
    const startYear = month >= 10 ? year : year - 1;
    const endYear = startYear + 1;
    return {
      label: `${startYear}-${endYear}`,
      startDate: `${startYear}-10-01`,
      endDate: `${endYear}-09-30`,
    };
  }

  findAll(): Promise<AcademicYear[]> { return this.years.findAll(); }

  async findById(id: string): Promise<AcademicYear> {
    const year = await this.years.findById(id);
    if (!year) throw error('ACADEMIC_YEAR_NOT_FOUND');
    return year;
  }

  async getActive(): Promise<AcademicYear> {
    const year = await this.years.findActive();
    if (!year) throw error('ACADEMIC_YEAR_NOT_FOUND');
    return year;
  }

  async create(input: CreateAcademicYearInput): Promise<AcademicYear> {
    const year = this.years.create({
      label: input.label,
      startDate: input.startDate,
      endDate: input.endDate,
      isActive: false,
    });
    return this.years.save(year);
  }

  async setActive(id: string): Promise<AcademicYear> {
    const current = await this.years.findActive();
    const next = await this.findById(id);
    if (current && current.id !== next.id) {
      current.isActive = false;
      await this.years.save(current);
    }
    next.isActive = true;
    return this.years.save(next);
  }

  async delete(id: string): Promise<void> {
    const year = await this.findById(id);
    if (year.isActive) throw error('ACADEMIC_YEAR_ALREADY_ACTIVE');
    await this.years.softDelete(id);
  }
}
