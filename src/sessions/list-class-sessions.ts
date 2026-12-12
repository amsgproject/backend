import {
  ClassTeachingCatalog,
  SessionPage,
  SessionRepository,
} from './session';

export class ListClassSessions {
  constructor(
    private readonly sessions: SessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    page: number,
    pageSize: number,
  ): Promise<SessionPage> {
    await this.teachingCatalog.ensureActiveClassExists(classId);
    return this.sessions.findPageByClassId(classId, page, pageSize);
  }
}
