import {
  ClassTeachingCatalog,
  Session,
  SessionIdGenerator,
  SessionRepository,
} from './session';
import { SessionDurationChoice } from './session-duration';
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
    private readonly sessions: SessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
    private readonly idGenerator: SessionIdGenerator,
    private readonly teachers: TeacherCatalog = new UnavailableTeacherCatalog(),
  ) {}

  async execute(
    classId: string,
    courseId: string,
    date: string,
    startTime: string,
    durationChoice: SessionDurationChoice,
    assignedTeacher: AssignedTeacher = new NoAssignedTeacher(),
  ): Promise<Session> {
    await assignedTeacher.fold(
      () => Promise.resolve(),
      (teacherId) => this.teachers.ensureActiveTeacherExists(teacherId),
    );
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
      assignedTeacher,
    );
    balance.allocate(session);
    const teacherSessions = await assignedTeacher.fold<
      Promise<ReadonlyArray<Session>>
    >(
      () => Promise.resolve([]),
      (teacherId) => this.sessions.findActiveByTeacherId(teacherId),
    );
    new SlotAvailabilityService().ensureAvailable(session, [
      new ClassSlotAvailabilityRule(classSessions),
      new TeacherSlotAvailabilityRule(teacherSessions),
    ]);
    await this.sessions.save(session);
    return session;
  }
}
