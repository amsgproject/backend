import { error } from '../commun/erreurs/catalogue-erreurs';
import { TeacherCatalog } from './assigned-teacher';
import {
  ClassTeachingCatalog,
  SessionDateRange,
  TeachingSession,
  TeachingSessionIdGenerator,
  TeachingSessionPage,
  TeachingSessionRepository,
} from './session';

import { TeachingSessionDurationPolicy } from './session-duration';

const MINUTES_PER_HOUR = 60;

/** Politique de durée fixe pour les tests : aucune lecture du paramétrage. */
export class FixedDurationPolicy implements TeachingSessionDurationPolicy {
  constructor(
    private readonly minimum = 120,
    private readonly byDefault = 120,
  ) {}

  minimumMinutes(): Promise<number> {
    return Promise.resolve(this.minimum);
  }

  defaultMinutes(): Promise<number> {
    return Promise.resolve(this.byDefault);
  }
}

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
  private readonly activeTeachers = new Set<string>();
  private pendingWrite = Promise.resolve();

  registerActiveTeacher(userId: string): void {
    this.activeTeachers.add(userId);
  }

  writeForClass<T>(
    _classId: string,
    operation: (sessions: TeachingSessionRepository) => Promise<T>,
  ): Promise<T> {
    const result = this.pendingWrite.then(() => operation(this));
    this.pendingWrite = result.then(
      () => undefined,
      () => undefined,
    );
    return result;
  }

  ensureTeacherAvailable(
    session: TeachingSession,
    requireActive: boolean,
  ): Promise<void> {
    const { teacherUserId } = session.toView();
    if (teacherUserId === undefined) return Promise.resolve();
    if (requireActive && !this.activeTeachers.has(teacherUserId)) {
      return Promise.reject(error('TEACHING_SESSION_TEACHER_UNAVAILABLE'));
    }
    session.ensureNoTeacherConflictWith(
      this.activeSessions().filter(
        (other) => other.toView().teacherUserId === teacherUserId,
      ),
    );
    return Promise.resolve();
  }

  findActiveByClassId(
    classId: string,
  ): Promise<ReadonlyArray<TeachingSession>> {
    return Promise.resolve(
      this.activeSessions().filter((session) =>
        session.belongsToClass(classId),
      ),
    );
  }

  findActiveByTeacherId(teacherId: string): Promise<ReadonlyArray<TeachingSession>> {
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
    dates?: SessionDateRange,
  ): Promise<TeachingSessionPage> {
    const matching = this.activeSessions().filter((session) => {
      const { date } = session.toView();
      return (
        session.belongsToClass(classId) &&
        (!dates || (date >= dates[0] && date <= dates[1]))
      );
    });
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

  findPageByTeacherId(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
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

export class SequentialSessionIdGenerator implements TeachingSessionIdGenerator {
  private readonly generatedIds = new Set<string>();

  next(): string {
    const nextId = `session-${this.generatedIds.size + 1}`;
    this.generatedIds.add(nextId);
    return nextId;
  }
}
