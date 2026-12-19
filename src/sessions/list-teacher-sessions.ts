import { TeacherCatalog } from './assigned-teacher';
import { TeachingSessionPage, TeachingSessionRepository } from './session';

export class ListTeacherSessions {
  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachers: TeacherCatalog,
  ) {}

  async execute(
    teacherId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    await this.teachers.ensureActiveTeacherExists(teacherId);
    return this.sessions.findPageByTeacherId(teacherId, page, pageSize);
  }
}
