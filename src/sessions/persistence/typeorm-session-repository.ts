import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { isUUID } from 'class-validator';
import { Between, DataSource, IsNull, Repository } from 'typeorm';
import { Role } from '../../commun/auth/role.enum';
import { User } from '../../utilisateurs/entities/utilisateur.entity';
import { Teacher } from '../../professeurs/entities/professeur.entity';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { Clock } from '../../commun/temps/horloge';
import { ClockingEntity } from '../../pointages/pointage.entity';
import {
  SessionDateRange,
  TeachingSession,
  TeachingSessionPage,
  TeachingSessionRepository,
} from '../session';
import { SessionSlot } from '../session-slot';
import { NoAssignedTeacher, TeacherAssignment } from '../assigned-teacher';
import { SessionOrmEntity } from './session.orm-entity';

@Injectable()
export class TypeOrmSessionRepository implements TeachingSessionRepository {
  constructor(
    @InjectRepository(SessionOrmEntity)
    private readonly repository: Repository<SessionOrmEntity>,
    private readonly dataSource: DataSource,
    private readonly clock: Clock,
  ) {}

  writeForClass<T>(
    classId: string,
    operation: (sessions: TeachingSessionRepository) => Promise<T>,
  ): Promise<T> {
    return (this.repository as any).manager.transaction(
      'READ COMMITTED',
      async (manager) => {
        // The class agenda and its teaching-hour balances share this transaction.
        await manager.query('SELECT pg_advisory_xact_lock(hashtext($1))', [
          'teaching-sessions:' + classId,
        ]);
        return operation(
          new TypeOrmSessionRepository(
            manager.getRepository(SessionOrmEntity),
            this.dataSource,
            this.clock,
          ),
        );
      },
    );
  }

  async ensureTeacherAvailable(
    session: TeachingSession,
    requireActive: boolean,
  ): Promise<void> {
    const { teacherUserId, date } = session.toView();
    if (teacherUserId === undefined) return;
    if (!isUUID(teacherUserId))
      throw error('TEACHING_SESSION_TEACHER_UNAVAILABLE');

    // Locking the account serializes bookings across classes for this teacher.
    const teacher = await (this.repository as any).manager.getRepository(User).findOne({
      where: { id: teacherUserId },
      withDeleted: true,
      lock: { mode: 'pessimistic_write' },
    });
    if (
      !teacher ||
      (requireActive &&
        (teacher.role !== Role.TEACHER || !teacher.active || teacher.deletedAt))
    ) {
      throw error('TEACHING_SESSION_TEACHER_UNAVAILABLE');
    }
    const bookings = await (this.repository as any).find({
      where: { teacherUserId, date },
    });
    session.ensureNoTeacherConflictWith(
      bookings.map((booking) => this.toDomain(booking)),
    );
  }

  async findActiveByTeacherId(
    teacherId: string,
  ): Promise<ReadonlyArray<TeachingSession>> {
    const entities = await (this.repository as any).find({
      where: { teacherId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC', id: 'ASC' },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findPageByTeacherId(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    const [entities, total] = await (this.repository as any).findAndCount({
      where: { teacherId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC', id: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { elements: entities.map((entity) => this.toDomain(entity)), total };
  }

  async findActiveByClassId(
    classId: string,
  ): Promise<ReadonlyArray<TeachingSession>> {
    const entities = await (this.repository as any).find({
      where: { classId },
      order: { date: 'ASC', startTime: 'ASC', createdAt: 'ASC' },
    });
    return entities.map((entity) => this.toDomain(entity));
  }

  async findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
    dates?: SessionDateRange,
  ): Promise<TeachingSessionPage> {
    const [entities, total] = await (this.repository as any).findAndCount({
      where: { classId, ...(dates && { date: Between(...dates) }) },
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
  ): Promise<TeachingSessionPage> {
    const [entities, total] = await (this.repository as any).findAndCount({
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

  async getById(id: string): Promise<TeachingSession> {
    const matching = await (this.repository as any).find({ where: { id }, take: 1 });
    if (matching.length === 0) {
      throw error('TEACHING_SESSION_NOT_FOUND');
    }
    return this.toDomain(matching[0]);
  }

  async save(session: TeachingSession): Promise<void> {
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
      teacherUserId: null as string | null,
    };
    await this.dataSource.transaction(async (manager) => {
      // La séance référence la fiche professeur ; teacher_user_id (clé étrangère
      // vers users) doit recevoir le compte de cette fiche, pas l'id de la fiche.
      if (persisted.teacherId !== '') {
        const teacher = await (manager.getRepository(Teacher) as any).findOne({
          where: { id: persisted.teacherId },
          withDeleted: true,
        });
        if (!teacher) throw error('PROFESSEUR_INTROUVABLE');
        persisted.teacherUserId = teacher.userId;
      }
      const sessions = manager.getRepository(SessionOrmEntity);
      const existing = await (sessions as any).findOne({
        where: { id: view.id },
        withDeleted: true,
        lock: { mode: 'pessimistic_write' },
      });
      if (existing?.deletedAt) throw error('SEANCE_INTROUVABLE');
      if (existing) {
        const clocking = await (manager.getRepository(ClockingEntity) as any)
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
      const matching = await (sessions as any).findOne({
        where: { id },
        lock: { mode: 'pessimistic_write' },
      });
      if (!matching) throw error('SEANCE_INTROUVABLE');
      await sessions.softRemove(matching);
      await (manager.getRepository(ClockingEntity) as any)
        .update(
          { sessionId: id, cancelledAt: IsNull() },
          { cancelledAt: this.clock.now(), creditedMinutes: 0 },
        );
    });
  }

  private toDomain(entity: SessionOrmEntity): TeachingSession {
    return new TeachingSession(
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
