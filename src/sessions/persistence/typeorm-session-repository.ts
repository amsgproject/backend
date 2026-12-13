import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, IsNull, Repository } from 'typeorm';
import { Clock } from '../../commun/temps/horloge';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { ClockingEntity } from '../../pointages/pointage.entity';
import { Session, SessionPage, SessionRepository } from '../session';
import { SessionSlot } from '../session-slot';
import { NoAssignedTeacher, TeacherAssignment } from '../assigned-teacher';
import { SessionOrmEntity } from './session.orm-entity';

@Injectable()
export class TypeOrmSessionRepository implements SessionRepository {
  constructor(
    @InjectRepository(SessionOrmEntity)
    private readonly repository: Repository<SessionOrmEntity>,
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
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
    await this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(SessionOrmEntity);
      const existing = await sessions.findOne({
        where: { id: view.id },
        withDeleted: true,
        lock: { mode: 'pessimistic_write' },
      });
      if (existing?.deletedAt) throw error('SEANCE_INTROUVABLE');
      if (existing) {
        const clocking = await manager
          .getRepository(ClockingEntity)
          .findOneBy({ sessionId: view.id });
        if (clocking) throw error('SEANCE_DEJA_POINTEE');
      }
      const entity = existing
        ? Object.assign(existing, persisted)
        : sessions.create({ id: view.id, ...persisted });
      await sessions.save(entity);
    });
  }

  async delete(id: string): Promise<void> {
    await this.dataSource.transaction(async (manager) => {
      const sessions = manager.getRepository(SessionOrmEntity);
      const matching = await sessions.findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!matching) throw error('SEANCE_INTROUVABLE');
      await sessions.softRemove(matching);
      await manager
        .getRepository(ClockingEntity)
        .update(
          { sessionId: id, cancelledAt: IsNull() },
          { cancelledAt: this.clock.now(), creditedMinutes: 0 },
        );
    });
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
