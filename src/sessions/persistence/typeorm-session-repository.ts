import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { Session, SessionPage, SessionRepository } from '../session';
import { SessionSlot } from '../session-slot';
import { NoAssignedTeacher, TeacherAssignment } from '../assigned-teacher';
import { SessionOrmEntity } from './session.orm-entity';

@Injectable()
export class TypeOrmSessionRepository implements SessionRepository {
  constructor(
    @InjectRepository(SessionOrmEntity)
    private readonly repository: Repository<SessionOrmEntity>,
  ) {}

  async findActiveByTeacherId(
    teacherId: string,
  ): Promise<ReadonlyArray<Session>> {
    const entities = await this.repository.find({
      where: { teacherId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC', id: 'ASC' },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findPageByTeacherId(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    const [entities, total] = await this.repository.findAndCount({
      where: { teacherId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC', id: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { elements: entities.map((entity) => this.toDomain(entity)), total };
  }

  async findActiveByClassId(classId: string): Promise<ReadonlyArray<Session>> {
    const entities = await this.repository.find({
      where: { classId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC' },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    const [entities, total] = await this.repository.findAndCount({
      where: { classId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      elements: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async findPageByTeaching(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    const [entities, total] = await this.repository.findAndCount({
      where: { classId, courseId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      elements: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async getById(id: string): Promise<Session> {
    const matching = await this.repository.find({ where: { id }, take: 1 });
    if (matching.length === 0) {
      throw error('SEANCE_INTROUVABLE');
    }
    return this.toDomain(matching[0]);
  }

  async save(session: Session): Promise<void> {
    const view = session.toView();
    const persisted = {
      classId: view.classId,
      courseId: view.courseId,
      date: view.date,
      startTime: view.startTime,
      durationMinutes: view.durationMinutes,
      teacherId: view.assignedTeacher.fold(
        () => '',
        (id) => id,
      ),
    };
    const existing = await this.repository.find({
      where: { id: view.id },
      take: 1,
    });
    const entity =
      existing.length > 0
        ? Object.assign(existing[0], persisted)
        : this.repository.create({ id: view.id, ...persisted });
    await this.repository.save(entity);
  }

  async delete(id: string): Promise<void> {
    const matching = await this.repository.find({ where: { id }, take: 1 });
    if (matching.length === 0) {
      throw error('SEANCE_INTROUVABLE');
    }
    await this.repository.softRemove(matching[0]);
  }

  private toDomain(entity: SessionOrmEntity): Session {
    return new Session(
      entity.id,
      entity.classId,
      entity.courseId,
      new SessionSlot(entity.date, entity.startTime, entity.durationMinutes),
      entity.teacherId === ''
        ? new NoAssignedTeacher()
        : new TeacherAssignment(entity.teacherId),
    );
  }
}
