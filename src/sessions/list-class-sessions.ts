import {
  ClassTeachingCatalog,
  TeachingSessionPage,
  TeachingSessionRepository,
} from './session';
import { parseSessionDate } from './session-slot';

export class ListClassSessions {
  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    page: number,
    pageSize: number,
    weekOf?: string,
  ): Promise<TeachingSessionPage> {
    await this.teachingCatalog.ensureActiveClassExists(classId);
    if (weekOf === undefined) {
      return this.sessions.findPageByClassId(classId, page, pageSize);
    }
    const end = parseSessionDate(weekOf);
    end.setUTCDate(end.getUTCDate() + 6);
    const lastDay =
      end.getUTCFullYear() > 9999
        ? '9999-12-31'
        : end.toISOString().slice(0, 10);
    return this.sessions.findPageByClassId(classId, page, pageSize, [
      weekOf,
      lastDay,
    ]);
  }
}
