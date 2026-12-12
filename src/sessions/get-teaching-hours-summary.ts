import {
  ClassTeachingCatalog,
  TeachingSessionRepository,
  TeachingHoursSummary,
} from './session';
import { TeachingHoursService } from './teaching-hours-service';

export class GetTeachingHoursSummary {
  private readonly teachingHours = new TeachingHoursService();

  constructor(
    private readonly sessions: TeachingSessionRepository,
    private readonly teachingCatalog: ClassTeachingCatalog,
  ) {}

  async execute(
    classId: string,
    courseId: string,
  ): Promise<TeachingHoursSummary> {
    const plannedMinutes = await this.teachingCatalog.getPlannedMinutes(
      classId,
      courseId,
    );
    const classSessions = await this.sessions.findActiveByClassId(classId);
    return this.teachingHours
      .calculateBalance(classId, courseId, plannedMinutes, classSessions)
      .toSummary();
  }
}
