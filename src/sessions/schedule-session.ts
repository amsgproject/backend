import {
  ClassTeachingCatalog,
  Session,
  SessionIdGenerator,
  SessionRepository,
} from './session';
import { SessionDurationChoice } from './session-duration';
import { SessionSlot } from './session-slot';
import { TeachingHoursService } from './teaching-hours-service';

export class ScheduleSession {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
    private readonly idGenerator: SessionIdGenerator,
  ) {}

  async execute(
    classId: string,
    courseId: string,
    date: string,
    startTime: string,
    durationChoice: SessionDurationChoice,
  ): Promise<Session> {
    const plannedMinutes = await this.teachingCatalog.getPlannedMinutes(
      classId,
      courseId,
    );
    const slot = new SessionSlot(date, startTime, durationChoice.resolve());
    const classSessions = await this.sessions.findActiveByClassId(classId);
    const balance = this.teachingHours.calculateBalance(
      classId,
      courseId,
      plannedMinutes,
      classSessions,
    );
    const session = new Session(
      this.idGenerator.next(),
      classId,
      courseId,
      slot,
    );
    balance.allocate(session);
    session.ensureNoConflictWith(classSessions);
    await this.sessions.save(session);
    return session;
  }
}
