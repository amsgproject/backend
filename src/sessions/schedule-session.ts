import {
  ClassTeachingCatalog,
  TeachingSession,
  TeachingSessionIdGenerator,
  TeachingSessionRepository,
} from './session';
import {
  MinimumDuration,
  SessionDurationChoice,
  TeachingSessionDurationPolicy,
} from './session-duration';
import { SessionSlot } from './session-slot';
import { TeachingHoursService } from './teaching-hours-service';

export class ScheduleSession {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
    private readonly idGenerator: TeachingSessionIdGenerator,
    private readonly durationPolicy: TeachingSessionDurationPolicy,
  ) {}

  async execute(
    classId: string,
    courseId: string,
    date: string,
    startTime: string,
    durationChoice: SessionDurationChoice,
    teacherUserId?: string,
  ): Promise<TeachingSession> {
    const plannedMinutes = await this.teachingCatalog.getPlannedMinutes(
      classId,
      courseId,
    );
    const durationMinutes = durationChoice.resolve(
      await this.durationPolicy.defaultMinutes(),
    );
    new MinimumDuration(await this.durationPolicy.minimumMinutes()).ensureMetBy(
      durationMinutes,
    );
    const slot = new SessionSlot(date, startTime, durationMinutes);
    return this.sessions.writeForClass(classId, async (sessions) => {
      const classSessions = await sessions.findActiveByClassId(classId);
      const balance = this.teachingHours.calculateBalance(
        classId,
        courseId,
        plannedMinutes,
        classSessions,
      );
      const session = new TeachingSession(
        this.idGenerator.next(),
        classId,
        courseId,
        slot,
        teacherUserId,
      );
      balance.allocate(session);
      session.ensureNoConflictWith(classSessions);
      await sessions.ensureTeacherAvailable(session, true);
      await sessions.save(session);
      return session;
    });
  }
}
