import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Affectation } from './entities/affectation.entity';

@Injectable()
export class AffectationsRepository {
  constructor(
    @InjectRepository(Affectation)
    private readonly repo: Repository<Affectation>,
  ) {}

  findAll(academicYearId?: string): Promise<Affectation[]> {
    const qb = this.repo
      .createQueryBuilder('a')
      .leftJoinAndSelect('a.teacher', 'teacher')
      .leftJoinAndSelect('teacher.user', 'user')
      .leftJoinAndSelect('a.room', 'room')
      .leftJoinAndSelect('a.academicYear', 'year')
      .orderBy('a.day_of_week', 'ASC')
      .addOrderBy('a.start_time', 'ASC');

    if (academicYearId) {
      qb.where('a.academic_year_id = :yearId', { yearId: academicYearId });
    }
    return qb.getMany();
  }

  findById(id: string): Promise<Affectation | null> {
    return this.repo.findOne({
      where: { id },
      relations: ['teacher', 'teacher.user', 'room', 'academicYear'],
    });
  }

  /** Toutes les affectations actives pour un jour et une année (pour vérifier les chevauchements). */
  findByYearAndDay(academicYearId: string, dayOfWeek: number): Promise<Affectation[]> {
    return this.repo.find({
      where: { academicYearId, dayOfWeek: dayOfWeek as any },
    });
  }

  /** Planning hebdomadaire d'un prof pour une année. */
  findByTeacher(teacherId: string, academicYearId: string): Promise<Affectation[]> {
    return this.repo.find({
      where: { teacherId, academicYearId },
      relations: ['room', 'academicYear'],
      order: { dayOfWeek: 'ASC', startTime: 'ASC' },
    });
  }

  /** Planning de classe pour une année. */
  findByClass(classId: string, academicYearId: string): Promise<Affectation[]> {
    return this.repo.find({
      where: { classId, academicYearId },
      relations: ['teacher', 'teacher.user', 'room'],
      order: { dayOfWeek: 'ASC', startTime: 'ASC' },
    });
  }

  save(affectation: Affectation): Promise<Affectation> {
    return this.repo.save(affectation);
  }

  create(data: Partial<Affectation>): Affectation {
    return this.repo.create(data);
  }

  async softDelete(id: string): Promise<void> {
    await this.repo.softDelete(id);
  }
}
