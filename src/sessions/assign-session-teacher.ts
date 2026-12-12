import { TeacherCatalog } from './assigned-teacher';
import { Session, SessionRepository } from './session';
import { TeacherSlotAvailabilityRule } from './slot-availability-service';

export class AssignSessionTeacher {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachers: TeacherCatalog,
  ) {}

  async execute(sessionId: string, teacherId: string): Promise<Session> {
    const session = await this.sessions.getById(sessionId);
    const assigned = session.assignTeacher(teacherId);
    await this.teachers.ensureActiveTeacherExists(teacherId);
    const teacherSessions =
      await this.sessions.findActiveByTeacherId(teacherId);
    new TeacherSlotAvailabilityRule(teacherSessions).ensureAvailableFor(
      assigned,
    );
    await this.sessions.save(assigned);
    return assigned;
  }
}
