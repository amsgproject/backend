import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { Clocking } from './clocking.entity';

@Injectable()
export class ClockingRepository {
  constructor(
    @InjectRepository(Clocking)
    private readonly repo: Repository<Clocking>,
  ) {}

  findByAffectationAndDate(
    affectationId: string,
    clockingDate: string,
  ): Promise<Clocking | null> {
    return (this.repo as any).findOne({
      where: { affectationId, clockingDate },
    }) as Promise<Clocking | null>;
  }

  findByTeacherAndDate(
    teacherId: string,
    clockingDate: string,
  ): Promise<Clocking[]> {
    return (this.repo as any).find({
      where: { teacherId, clockingDate },
      relations: ['affectation', 'affectation.room', 'affectation.academicYear'],
    }) as Promise<Clocking[]>;
  }

  findByTeacher(
    teacherId: string,
    fromDate: string,
    toDate: string,
  ): Promise<Clocking[]> {
    return (this.repo as any)
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.affectation', 'a')
      .leftJoinAndSelect('a.room', 'room')
      .leftJoinAndSelect('a.academicYear', 'year')
      .where('c.teacher_id = :teacherId', { teacherId })
      .andWhere('c.clocking_date >= :fromDate', { fromDate })
      .andWhere('c.clocking_date <= :toDate', { toDate })
      .orderBy('c.clocking_date', 'DESC')
      .addOrderBy('c.recorded_at', 'DESC')
      .getMany() as Promise<Clocking[]>;
  }

  findAll(fromDate: string, toDate: string, teacherId?: string): Promise<Clocking[]> {
    const qb = (this.repo as any)
      .createQueryBuilder('c')
      .leftJoinAndSelect('c.affectation', 'a')
      .leftJoinAndSelect('a.teacher', 'teacher')
      .leftJoinAndSelect('teacher.user', 'user')
      .leftJoinAndSelect('a.room', 'room')
      .leftJoinAndSelect('a.academicYear', 'year')
      .where('c.clocking_date >= :fromDate', { fromDate })
      .andWhere('c.clocking_date <= :toDate', { toDate })
      .orderBy('c.clocking_date', 'DESC')
      .addOrderBy('teacher.id', 'ASC');
    if (teacherId) qb.andWhere('c.teacher_id = :teacherId', { teacherId });
    return qb.getMany() as Promise<Clocking[]>;
  }

  save(data: Partial<Clocking>): Promise<Clocking> {
    return this.repo.save(this.repo.create(data));
  }
}
