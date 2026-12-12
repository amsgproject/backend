import { AssignedTeacher } from './assigned-teacher';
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
  findActiveByTeacherId(teacherId: string): Promise<ReadonlyArray<Session>>;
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
  findPageByTeacherId(
    teacherId: string,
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
  readonly assignedTeacher: AssignedTeacher;
}

export class Session {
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

  hasSameIdAs(other: Session): boolean {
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

  conflictsWith(other: Session): boolean {
    return other.overlapsExcludingSelf(this.id, this.slot);
  }

  compareChronologically(other: Session): number {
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

  assignTeacher(teacherId: string): Session {
    return new Session(
      this.id,
      this.classId,
      this.courseId,
      this.slot,
      this.assignedTeacher.assign(teacherId),
    );
  }

  unassignTeacher(): Session {
    return new Session(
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
  ): Session {
    return new Session(
      this.id,
      this.classId,
      this.courseId,
      this.slot.reschedule(date, startTime, durationUpdate),
      this.assignedTeacher,
    );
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
      assignedTeacher: this.assignedTeacher,
    };
  }

  private overlapsExcludingSelf(
    otherId: string,
    otherSlot: SessionSlot,
  ): boolean {
    return !this.hasId(otherId) && this.slot.overlapsWith(otherSlot);
  }
}
