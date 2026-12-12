import {
  ClassTeachingCatalog,
  TeachingSessionPage,
  TeachingSessionRepository,
} from './session';

export class ListTeachingSessions {
  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    courseId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    await this.teachingCatalog.getPlannedMinutes(classId, courseId);
    return this.sessions.findPageByTeaching(classId, courseId, page, pageSize);
  }
}
