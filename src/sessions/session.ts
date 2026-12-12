import { error } from '../commun/erreurs/catalogue-erreurs';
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

export interface TeachingSessionRepository {
  findActiveByClassId(classId: string): Promise<ReadonlyArray<TeachingSession>>;
  findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage>;
  findPageByTeaching(
    classId: string,
    courseId: string,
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
}

export class TeachingSession {
  constructor(
    private readonly id: string,
    private readonly classId: string,
    private readonly courseId: string,
    private readonly slot: SessionSlot,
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

  conflictsWith(other: TeachingSession): boolean {
    return other.overlapsExcludingSelf(this.id, this.slot);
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
    );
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
    };
  }

  private overlapsExcludingSelf(
    otherId: string,
    otherSlot: SessionSlot,
  ): boolean {
    return !this.hasId(otherId) && this.slot.overlapsWith(otherSlot);
  }
}
