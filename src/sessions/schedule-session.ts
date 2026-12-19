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
import {
  AssignedTeacher,
  NoAssignedTeacher,
  TeacherCatalog,
  UnavailableTeacherCatalog,
} from './assigned-teacher';
import {
  ClassSlotAvailabilityRule,
  SlotAvailabilityService,
  TeacherSlotAvailabilityRule,
} from './slot-availability-service';

export class ScheduleSession {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
    private readonly idGenerator: TeachingSessionIdGenerator,
    private readonly durationPolicy: TeachingSessionDurationPolicy,
    private readonly teachers: TeacherCatalog = new UnavailableTeacherCatalog(),
  ) {}

  async execute(
    classId: string,
    courseId: string,
    date: string,
    startTime: string,
    durationChoice: SessionDurationChoice,
    assignedTeacher: AssignedTeacher = new NoAssignedTeacher(),
  ): Promise<TeachingSession> {
    await assignedTeacher.fold(
      () => Promise.resolve(),
      (teacherId) => this.teachers.ensureActiveTeacherExists(teacherId),
    );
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
        assignedTeacher,
      );
      balance.allocate(session);
      const teacherSessions = await assignedTeacher.fold<
        Promise<ReadonlyArray<TeachingSession>>
      >(
        () => Promise.resolve([]),
        (teacherId) => sessions.findActiveByTeacherId(teacherId),
      );
      new SlotAvailabilityService().ensureAvailable(session, [
        new ClassSlotAvailabilityRule(classSessions),
        new TeacherSlotAvailabilityRule(teacherSessions),
      ]);
      await sessions.save(session);
      return session;
    });
  }
}
