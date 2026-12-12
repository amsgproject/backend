import {
  ClassTeachingCatalog,
  TeachingSessionPage,
  TeachingSessionRepository,
} from './session';

export class ListClassSessions {
  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<TeachingSessionPage> {
    await this.teachingCatalog.ensureActiveClassExists(classId);
    return this.sessions.findPageByClassId(classId, page, pageSize);
  }
}
