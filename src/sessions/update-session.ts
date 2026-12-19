import {
  ClassTeachingCatalog,
  TeachingSession,
  TeachingSessionRepository,
} from './session';
import {
  MinimumDuration,
  SessionDurationUpdate,
  TeachingSessionDurationPolicy,
} from './session-duration';
import { TeachingHoursService } from './teaching-hours-service';
import {
  ClassSlotAvailabilityRule,
  SlotAvailabilityService,
  TeacherSlotAvailabilityRule,
} from './slot-availability-service';

export class UpdateSession {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
    private readonly durationPolicy: TeachingSessionDurationPolicy,
  ) {}

  async execute(
    sessionId: string,
    date: string,
    startTime: string,
    durationUpdate: SessionDurationUpdate,
  ): Promise<TeachingSession> {
    const original = await this.sessions.getById(sessionId);
    const { classId, courseId } = original.toView();
    const minimum = new MinimumDuration(
      await this.durationPolicy.minimumMinutes(),
    );
    const plannedMinutes = await this.teachingCatalog.getPlannedMinutes(
      classId,
      courseId,
    );
    return this.sessions.writeForClass(classId, async (sessions) => {
      const currentSession = await sessions.getById(sessionId);
      const rescheduledSession = currentSession.reschedule(
        date,
        startTime,
        durationUpdate,
      );
      durationUpdate.ensureAllowedBy(minimum);
      const classSessions = await sessions.findActiveByClassId(classId);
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
        .assignedTeacher.fold<Promise<ReadonlyArray<TeachingSession>>>(
          () => Promise.resolve([]),
          (teacherId) => sessions.findActiveByTeacherId(teacherId),
        );
      new SlotAvailabilityService().ensureAvailable(rescheduledSession, [
        new ClassSlotAvailabilityRule(classSessions),
        new TeacherSlotAvailabilityRule(teacherSessions),
      ]);
      await sessions.save(rescheduledSession);
      return rescheduledSession;
    });
  }
}
