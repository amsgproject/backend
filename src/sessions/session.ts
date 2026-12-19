import { error } from '../commun/erreurs/catalogue-erreurs';
import { AssignedTeacher } from './assigned-teacher';
import { SessionDurationUpdate } from './session-duration';
import { SessionSlot } from './session-slot';

export interface TeachingSessionPage {
  readonly elements: ReadonlyArray<TeachingSession>;
  readonly total: number;
}

export interface TeachingHoursSummary {
  readonly classId: string;
  readonly courseId: string;
  readonly plannedMinutes: number;
  readonly scheduledMinutes: number;
  readonly remainingMinutes: number;
}

export interface TeachingSessionIdGenerator {
  next(): string;
}

export interface ClassTeachingCatalog {
  ensureActiveClassExists(classId: string): Promise<void>;
  getPlannedMinutes(classId: string, courseId: string): Promise<number>;
}

export type SessionDateRange = readonly [from: string, through: string];

export interface TeachingSessionRepository {
  writeForClass<T>(
    classId: string,
    operation: (sessions: TeachingSessionRepository) => Promise<T>,
  ): Promise<T>;
  ensureTeacherAvailable(
    session: TeachingSession,
    requireActive: boolean,
  ): Promise<void>;
  findActiveByClassId(classId: string): Promise<ReadonlyArray<TeachingSession>>;
  findActiveByTeacherId(teacherId: string): Promise<ReadonlyArray<TeachingSession>>;
  findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
    dates?: SessionDateRange,
  ): Promise<TeachingSessionPage>;
  findPageByTeaching(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage>;
  findPageByTeacherId(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage>;
  getById(id: string): Promise<TeachingSession>;
  save(session: TeachingSession): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface TeachingSessionView {
  readonly id: string;
  readonly classId: string;
  readonly courseId: string;
  readonly date: string;
  readonly startTime: string;
  readonly durationMinutes: number;
  readonly teacherUserId?: string;
  readonly assignedTeacher: AssignedTeacher;
}

export class TeachingSession {
  constructor(
    private readonly id: string,
    private readonly classId: string,
    private readonly courseId: string,
    private readonly slot: SessionSlot,
    private readonly assignedTeacher: AssignedTeacher,
  ) {}

  hasId(id: string): boolean {
    return this.id === id;
  }

  hasSameIdAs(other: TeachingSession): boolean {
    return other.hasId(this.id);
  }

  belongsToClass(classId: string): boolean {
    return this.classId === classId;
  }

  belongsToTeaching(classId: string, courseId: string): boolean {
    return this.belongsToClass(classId) && this.courseId === courseId;
  }

  isAssignedToTeacher(teacherId: string): boolean {
    return this.assignedTeacher.matches(teacherId);
  }

  conflictsWith(other: TeachingSession): boolean {
    return other.overlapsExcludingSelf(this.id, this.slot);
  }

  compareChronologically(other: TeachingSession): number {
    return this.slot.compareChronologically(other.slot);
  }

  addDurationTo(accumulatedMinutes: number): number {
    return this.slot.addDurationTo(accumulatedMinutes);
  }

  addDurationForTeaching(
    classId: string,
    courseId: string,
    accumulatedMinutes: number,
  ): number {
    return this.belongsToTeaching(classId, courseId)
      ? this.addDurationTo(accumulatedMinutes)
      : accumulatedMinutes;
  }

  assignTeacher(teacherId: string): TeachingSession {
    return new TeachingSession(
      this.id,
      this.classId,
      this.courseId,
      this.slot,
      this.assignedTeacher.assign(teacherId),
    );
  }

  unassignTeacher(): TeachingSession {
    return new TeachingSession(
      this.id,
      this.classId,
      this.courseId,
      this.slot,
      this.assignedTeacher.unassign(),
    );
  }

  reschedule(
    date: string,
    startTime: string,
    durationUpdate: SessionDurationUpdate,
  ): TeachingSession {
    return new TeachingSession(
      this.id,
      this.classId,
      this.courseId,
      this.slot.reschedule(date, startTime, durationUpdate),
      this.assignedTeacher,
    );
  }

  ensureNoTeacherConflictWith(
    existingTeacherSessions: ReadonlyArray<TeachingSession>,
  ): void {
    if (
      existingTeacherSessions.some((existing) => existing.conflictsWith(this))
    ) {
      throw error('TEACHING_SESSION_TEACHER_OVERLAP');
    }
  }

  ensureNoConflictWith(
    existingClassSessions: ReadonlyArray<TeachingSession>,
  ): void {
    if (
      existingClassSessions.some((existing) => existing.conflictsWith(this))
    ) {
      throw error('TEACHING_SESSION_OVERLAP');
    }
  }

  toView(): TeachingSessionView {
    const slotView = this.slot.toView();
    return {
      id: this.id,
      classId: this.classId,
      courseId: this.courseId,
      date: slotView.date,
      startTime: slotView.startTime,
      durationMinutes: slotView.durationMinutes,
      assignedTeacher: this.assignedTeacher,
      ...(this.assignedTeacher.fold<{ teacherUserId?: string }>(
        () => ({}),
        (id) => ({ teacherUserId: id }),
      )),
    };
  }

  private overlapsExcludingSelf(
    otherId: string,
    otherSlot: SessionSlot,
  ): boolean {
    return !this.hasId(otherId) && this.slot.overlapsWith(otherSlot);
  }
}
