import { error } from '../commun/erreurs/catalogue-erreurs';
import {
  ClassTeachingCatalog,
  TeachingSession,
  TeachingSessionIdGenerator,
  TeachingSessionPage,
  TeachingSessionRepository,
} from './session';

const MINUTES_PER_HOUR = 60;

export interface PlannedCourseHours {
  readonly courseId: string;
  readonly annualHours: number;
}

interface ClassProgramState {
  getPlannedMinutes(courseId: string): Promise<number>;
}

class UnassignedClassProgramState implements ClassProgramState {
  getPlannedMinutes(): Promise<number> {
    return Promise.reject(error('CLASS_WITHOUT_PROGRAM'));
  }
}

class AssignedClassProgramState implements ClassProgramState {
  constructor(private readonly teachings: ReadonlyArray<PlannedCourseHours>) {}

  getPlannedMinutes(courseId: string): Promise<number> {
    const matching = this.teachings.filter(
      (teaching) => teaching.courseId === courseId,
    );
    if (matching.length === 0) {
      return Promise.reject(error('COURSE_NOT_IN_PROGRAM'));
    }
    return Promise.resolve(matching[0].annualHours * MINUTES_PER_HOUR);
  }
}

interface RegisteredClassEntry {
  readonly classId: string;
  readonly programState: ClassProgramState;
}

export class InMemorySessionRepository implements TeachingSessionRepository {
  private sessions: ReadonlyArray<TeachingSession> = [];
  private readonly deletedIds = new Set<string>();

  findActiveByClassId(
    classId: string,
  ): Promise<ReadonlyArray<TeachingSession>> {
    return Promise.resolve(
      this.activeSessions().filter((session) =>
        session.belongsToClass(classId),
      ),
    );
  }

  findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    const matching = this.activeSessions().filter((session) =>
      session.belongsToClass(classId),
    );
    return Promise.resolve(this.paginate(matching, page, pageSize));
  }

  findPageByTeaching(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    const matching = this.activeSessions().filter((session) =>
      session.belongsToTeaching(classId, courseId),
    );
    return Promise.resolve(this.paginate(matching, page, pageSize));
  }

  getById(id: string): Promise<TeachingSession> {
    const matching = this.activeSessions().filter((session) =>
      session.hasId(id),
    );
    if (matching.length === 0) {
      return Promise.reject(error('TEACHING_SESSION_NOT_FOUND'));
    }
    return Promise.resolve(matching[0]);
  }

  save(session: TeachingSession): Promise<void> {
    const exists = this.sessions.some((existing) =>
      existing.hasSameIdAs(session),
    );
    this.sessions = exists
      ? this.sessions.map((existing) =>
          existing.hasSameIdAs(session) ? session : existing,
        )
      : [...this.sessions, session];
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.deletedIds.add(id);
    return Promise.resolve();
  }

  private activeSessions(): ReadonlyArray<TeachingSession> {
    return this.sessions.filter(
      (session) =>
        ![...this.deletedIds].some((deletedId) => session.hasId(deletedId)),
    );
  }

  private paginate(
    items: ReadonlyArray<TeachingSession>,
    page: number,
    pageSize: number,
  ): TeachingSessionPage {
    const start = (page - 1) * pageSize;
    return {
      elements: items.slice(start, start + pageSize),
      total: items.length,
    };
  }
}

export class InMemoryClassTeachingCatalog implements ClassTeachingCatalog {
  private entries: ReadonlyArray<RegisteredClassEntry> = [];
  private readonly deletedClassIds = new Set<string>();

  registerUnassignedClass(classId: string): void {
    this.entries = [
      ...this.entries,
      {
        classId,
        programState: new UnassignedClassProgramState(),
      },
    ];
  }

  registerClassWithProgram(
    classId: string,
    teachings: ReadonlyArray<PlannedCourseHours>,
  ): void {
    this.entries = [
      ...this.entries,
      {
        classId,
        programState: new AssignedClassProgramState(teachings),
      },
    ];
  }

  deleteClass(classId: string): void {
    this.deletedClassIds.add(classId);
  }

  ensureActiveClassExists(classId: string): Promise<void> {
    return this.activeEntries().some((entry) => entry.classId === classId)
      ? Promise.resolve()
      : Promise.reject(error('CLASS_NOT_FOUND'));
  }

  getPlannedMinutes(classId: string, courseId: string): Promise<number> {
    const matching = this.activeEntries().filter(
      (entry) => entry.classId === classId,
    );
    if (matching.length === 0) {
      return Promise.reject(error('CLASS_NOT_FOUND'));
    }
    return matching[0].programState.getPlannedMinutes(courseId);
  }

  private activeEntries(): ReadonlyArray<RegisteredClassEntry> {
    return this.entries.filter(
      (entry) => !this.deletedClassIds.has(entry.classId),
    );
  }
}

export class SequentialSessionIdGenerator implements TeachingSessionIdGenerator {
  private readonly generatedIds = new Set<string>();

  next(): string {
    const nextId = `session-${this.generatedIds.size + 1}`;
    this.generatedIds.add(nextId);
    return nextId;
  }
}
