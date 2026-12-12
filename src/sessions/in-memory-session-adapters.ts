import { error } from '../commun/erreurs/catalogue-erreurs';
import { TeacherCatalog } from './assigned-teacher';
import {
  ClassTeachingCatalog,
  Session,
  SessionIdGenerator,
  SessionPage,
  SessionRepository,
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
    return Promise.reject(error('CLASSE_SANS_PROGRAMME'));
  }
}

class AssignedClassProgramState implements ClassProgramState {
  constructor(private readonly teachings: ReadonlyArray<PlannedCourseHours>) {}

  getPlannedMinutes(courseId: string): Promise<number> {
    const matching = this.teachings.filter(
      (teaching) => teaching.courseId === courseId,
    );
    if (matching.length === 0) {
      return Promise.reject(error('MATIERE_ABSENTE_DU_PROGRAMME'));
    }
    return Promise.resolve(matching[0].annualHours * MINUTES_PER_HOUR);
  }
}

interface RegisteredClassEntry {
  readonly classId: string;
  readonly programState: ClassProgramState;
}

export class InMemorySessionRepository implements SessionRepository {
  private sessions: ReadonlyArray<Session> = [];
  private readonly deletedIds = new Set<string>();

  findActiveByClassId(classId: string): Promise<ReadonlyArray<Session>> {
    return Promise.resolve(
      this.activeSessions().filter((session) =>
        session.belongsToClass(classId),
      ),
    );
  }

  findActiveByTeacherId(teacherId: string): Promise<ReadonlyArray<Session>> {
    return Promise.resolve(
      this.activeSessions().filter((session) =>
        session.isAssignedToTeacher(teacherId),
      ),
    );
  }

  findPageByClassId(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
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
  ): Promise<SessionPage> {
    const matching = this.activeSessions().filter((session) =>
      session.belongsToTeaching(classId, courseId),
    );
    return Promise.resolve(this.paginate(matching, page, pageSize));
  }

  findPageByTeacherId(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    const matching = this.activeSessions().filter((session) =>
      session.isAssignedToTeacher(teacherId),
    );
    return Promise.resolve(
      this.paginate(
        [...matching].sort((first, second) =>
          first.compareChronologically(second),
        ),
        page,
        pageSize,
      ),
    );
  }

  getById(id: string): Promise<Session> {
    const matching = this.activeSessions().filter((session) =>
      session.hasId(id),
    );
    if (matching.length === 0) {
      return Promise.reject(error('SEANCE_INTROUVABLE'));
    }
    return Promise.resolve(matching[0]);
  }

  save(session: Session): Promise<void> {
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

  private activeSessions(): ReadonlyArray<Session> {
    return this.sessions.filter(
      (session) =>
        ![...this.deletedIds].some((deletedId) => session.hasId(deletedId)),
    );
  }

  private paginate(
    items: ReadonlyArray<Session>,
    page: number,
    pageSize: number,
  ): SessionPage {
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
      : Promise.reject(error('CLASSE_INTROUVABLE'));
  }

  getPlannedMinutes(classId: string, courseId: string): Promise<number> {
    const matching = this.activeEntries().filter(
      (entry) => entry.classId === classId,
    );
    if (matching.length === 0) {
      return Promise.reject(error('CLASSE_INTROUVABLE'));
    }
    return matching[0].programState.getPlannedMinutes(courseId);
  }

  private activeEntries(): ReadonlyArray<RegisteredClassEntry> {
    return this.entries.filter(
      (entry) => !this.deletedClassIds.has(entry.classId),
    );
  }
}

export class InMemoryTeacherCatalog implements TeacherCatalog {
  private readonly registeredTeacherIds = new Set<string>();
  private readonly inactiveTeacherIds = new Set<string>();
  private readonly deletedTeacherIds = new Set<string>();

  registerActiveTeacher(teacherId: string): void {
    this.registeredTeacherIds.add(teacherId);
  }

  deactivateTeacher(teacherId: string): void {
    this.inactiveTeacherIds.add(teacherId);
  }

  deleteTeacher(teacherId: string): void {
    this.deletedTeacherIds.add(teacherId);
  }

  ensureActiveTeacherExists(teacherId: string): Promise<void> {
    return this.isActiveTeacher(teacherId)
      ? Promise.resolve()
      : Promise.reject(error('PROFESSEUR_INTROUVABLE'));
  }

  private isActiveTeacher(teacherId: string): boolean {
    return (
      this.registeredTeacherIds.has(teacherId) &&
      !this.inactiveTeacherIds.has(teacherId) &&
      !this.deletedTeacherIds.has(teacherId)
    );
  }
}

export class SequentialSessionIdGenerator implements SessionIdGenerator {
  private readonly generatedIds = new Set<string>();

  next(): string {
    const nextId = `session-${this.generatedIds.size + 1}`;
    this.generatedIds.add(nextId);
    return nextId;
  }
}
