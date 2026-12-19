import { Injectable } from '@nestjs/common';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { SettingsService } from '../parametres/parametres.service';
import { AffectationsRepository } from './affectations.repository';
import { Affectation } from './entities/affectation.entity';
import { findConflict, SlotCandidate } from './domain/overlap';
import { TIMETABLE_DEFAULT_DURATION } from './parametres-affectations';
import {
  CreateAffectationInput,
  UpdateAffectationInput,
} from './dto/affectation.dto';

@Injectable()
export class AffectationsService {
  constructor(
    private readonly affectations: AffectationsRepository,
    private readonly settings: SettingsService,
  ) {}

  findAll(academicYearId?: string): Promise<Affectation[]> {
    return this.affectations.findAll(academicYearId);
  }

  findByTeacher(
    teacherId: string,
    academicYearId: string,
  ): Promise<Affectation[]> {
    return this.affectations.findByTeacher(teacherId, academicYearId);
  }

  findByClass(classId: string, academicYearId: string): Promise<Affectation[]> {
    return this.affectations.findByClass(classId, academicYearId);
  }

  async findById(id: string): Promise<Affectation> {
    const a = await this.affectations.findById(id);
    if (!a) throw error('AFFECTATION_NOT_FOUND');
    return a;
  }

  async create(input: CreateAffectationInput): Promise<Affectation> {
    const durationMinutes =
      input.durationMinutes ??
      (await this.settings.get(TIMETABLE_DEFAULT_DURATION));

    const candidate: SlotCandidate = {
      teacherId: input.teacherId,
      classId: input.classId,
      roomId: input.roomId,
      dayOfWeek: input.dayOfWeek,
      startTime: input.startTime,
      durationMinutes,
      academicYearId: input.academicYearId,
    };

    await this.checkConflicts(candidate);

    const affectation = this.affectations.create({
      academicYearId: input.academicYearId,
      teacherId: input.teacherId,
      classId: input.classId,
      courseId: input.courseId,
      roomId: input.roomId,
      dayOfWeek: input.dayOfWeek as any,
      startTime: input.startTime,
      durationMinutes,
    });
    const saved = await this.affectations.save(affectation);
    // Recharge avec les relations (professeur, salle, année) exposées en GraphQL.
    return this.findById(saved.id);
  }

  async update(
    id: string,
    input: UpdateAffectationInput,
  ): Promise<Affectation> {
    const existing = await this.findById(id);

    const durationMinutes = input.durationMinutes ?? existing.durationMinutes;
    const candidate: SlotCandidate = {
      teacherId: input.teacherId ?? existing.teacherId,
      classId: input.classId ?? existing.classId,
      roomId: input.roomId ?? existing.roomId,
      dayOfWeek: input.dayOfWeek ?? existing.dayOfWeek,
      startTime: input.startTime ?? existing.startTime,
      durationMinutes,
      academicYearId: existing.academicYearId,
    };

    await this.checkConflicts(candidate, id);

    if (input.teacherId !== undefined) existing.teacherId = input.teacherId;
    if (input.classId !== undefined) existing.classId = input.classId;
    if (input.courseId !== undefined) existing.courseId = input.courseId;
    if (input.roomId !== undefined) existing.roomId = input.roomId;
    if (input.dayOfWeek !== undefined)
      existing.dayOfWeek = input.dayOfWeek as any;
    if (input.startTime !== undefined) existing.startTime = input.startTime;
    if (input.durationMinutes !== undefined)
      existing.durationMinutes = input.durationMinutes;

    // Les relations chargées sont celles d'avant la modification : on recharge.
    const { teacher: _t, room: _r, academicYear: _y, ...colonnes } = existing;
    await this.affectations.save(colonnes as Affectation);
    return this.findById(id);
  }

  async delete(id: string): Promise<void> {
    await this.findById(id);
    await this.affectations.softDelete(id);
  }

  private async checkConflicts(
    candidate: SlotCandidate,
    excludeId?: string,
  ): Promise<void> {
    const existing = await this.affectations.findByYearAndDay(
      candidate.academicYearId,
      candidate.dayOfWeek,
    );
    const conflict = findConflict(candidate, existing as any, excludeId);
    if (conflict === 'TEACHER') throw error('AFFECTATION_TEACHER_CONFLICT');
    if (conflict === 'CLASS') throw error('AFFECTATION_CLASS_CONFLICT');
    if (conflict === 'ROOM') throw error('AFFECTATION_ROOM_CONFLICT');
  }
}
