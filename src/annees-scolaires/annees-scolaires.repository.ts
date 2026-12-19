import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AcademicYear } from './entities/annee-scolaire.entity';

@Injectable()
export class AcademicYearsRepository {
  constructor(
    @InjectRepository(AcademicYear)
    private readonly repo: Repository<AcademicYear>,
  ) {}

  findAll(): Promise<AcademicYear[]> {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore TS2589: TypeORM deep type recursion with date columns — known issue
    return this.repo.find({ order: { startDate: 'DESC' } });
  }

  findById(id: string): Promise<AcademicYear | null> {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore TS2589: TypeORM deep type recursion with date columns — known issue
    return this.repo.findOneBy({ id });
  }

  findActive(): Promise<AcademicYear | null> {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore TS2589: TypeORM deep type recursion with date columns — known issue
    return this.repo.findOneBy({ isActive: true });
  }

  findByLabel(label: string): Promise<AcademicYear | null> {
    // eslint-disable-next-line @typescript-eslint/ban-ts-comment
    // @ts-ignore TS2589: TypeORM deep type recursion with date columns — known issue
    return this.repo.findOneBy({ label });
  }

  save(year: AcademicYear): Promise<AcademicYear> {
    return this.repo.save(year);
  }

  create(data: Partial<AcademicYear>): AcademicYear {
    return this.repo.create(data);
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.softDelete(id);
  }
}
