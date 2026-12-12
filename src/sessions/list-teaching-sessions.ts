import {
  ClassTeachingCatalog,
  SessionPage,
  SessionRepository,
} from './session';

export class ListTeachingSessions {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    await this.teachingCatalog.getPlannedMinutes(classId, courseId);
    return this.sessions.findPageByTeaching(classId, courseId, page, pageSize);
  }
}
