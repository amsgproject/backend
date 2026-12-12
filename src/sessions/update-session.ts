import { ClassTeachingCatalog, Session, SessionRepository } from './session';
import { SessionDurationUpdate } from './session-duration';
import { TeachingHoursService } from './teaching-hours-service';
import {
  ClassSlotAvailabilityRule,
  SlotAvailabilityService,
  TeacherSlotAvailabilityRule,
} from './slot-availability-service';

export class UpdateSession {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    sessionId: string,
    date: string,
    startTime: string,
    durationUpdate: SessionDurationUpdate,
  ): Promise<Session> {
    const currentSession = await this.sessions.getById(sessionId);
    const { classId, courseId } = currentSession.toView();
    const plannedMinutes = await this.teachingCatalog.getPlannedMinutes(
      classId,
      courseId,
    );
    const rescheduledSession = currentSession.reschedule(
      date,
      startTime,
      durationUpdate,
    );
    const classSessions = await this.sessions.findActiveByClassId(classId);
    const balance = this.teachingHours.calculateBalanceExcluding(
      currentSession,
      classId,
      courseId,
      plannedMinutes,
      classSessions,
    );
    balance.allocate(rescheduledSession);
    const teacherSessions = await currentSession
      .toView()
      .assignedTeacher.fold<Promise<ReadonlyArray<Session>>>(
        () => Promise.resolve([]),
        (teacherId) => this.sessions.findActiveByTeacherId(teacherId),
      );
    new SlotAvailabilityService().ensureAvailable(rescheduledSession, [
      new ClassSlotAvailabilityRule(classSessions),
      new TeacherSlotAvailabilityRule(teacherSessions),
    ]);
    await this.sessions.save(rescheduledSession);
    return rescheduledSession;
  }
}
