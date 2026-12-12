import { error } from '../commun/erreurs/catalogue-erreurs';
import { SessionDurationUpdate } from './session-duration';
import { SessionSlot } from './session-slot';

export interface SessionPage {
  readonly elements: ReadonlyArray<Session>;
  readonly total: number;
}

export interface TeachingHoursSummary {
  readonly classId: string;
  readonly courseId: string;
  readonly plannedMinutes: number;
  readonly scheduledMinutes: number;
  readonly remainingMinutes: number;
}

export interface SessionIdGenerator {
  next(): string;
}

export interface ClassTeachingCatalog {
  ensureActiveClassExists(classId: string): Promise<void>;
  getPlannedMinutes(classId: string, courseId: string): Promise<number>;
}

export interface SessionRepository {
  findActiveByClassId(classId: string): Promise<ReadonlyArray<Session>>;
  findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage>;
  findPageByTeaching(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage>;
  getById(id: string): Promise<Session>;
  save(session: Session): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface SessionView {
  readonly id: string;
  readonly classId: string;
  readonly courseId: string;
  readonly date: string;
  readonly startTime: string;
  readonly durationMinutes: number;
}

export class Session {
  constructor(
    private readonly id: string,
    private readonly classId: string,
    private readonly courseId: string,
    private readonly slot: SessionSlot,
  ) {}

  hasId(id: string): boolean {
    return this.id === id;
  }

  hasSameIdAs(other: Session): boolean {
    return other.hasId(this.id);
  }

  belongsToClass(classId: string): boolean {
    return this.classId === classId;
  }

  belongsToTeaching(classId: string, courseId: string): boolean {
    return this.belongsToClass(classId) && this.courseId === courseId;
  }

  conflictsWith(other: Session): boolean {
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
  ): Session {
    return new Session(
      this.id,
      this.classId,
      this.courseId,
      this.slot.reschedule(date, startTime, durationUpdate),
    );
  }

  ensureNoConflictWith(existingClassSessions: ReadonlyArray<Session>): void {
    if (
      existingClassSessions.some((existing) => existing.conflictsWith(this))
    ) {
      throw error('SEANCE_CHEVAUCHEMENT_HORAIRE');
    }
  }

  toView(): SessionView {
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
