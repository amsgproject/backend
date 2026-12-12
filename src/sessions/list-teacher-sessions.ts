import { TeacherCatalog } from './assigned-teacher';
import { SessionPage, SessionRepository } from './session';

export class ListTeacherSessions {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachers: TeacherCatalog,
  ) {}

  async execute(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    await this.teachers.ensureActiveTeacherExists(teacherId);
    return this.sessions.findPageByTeacherId(teacherId, page, pageSize);
  }
}
