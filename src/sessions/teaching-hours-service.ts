import { error } from '../commun/erreurs/catalogue-erreurs';
import { TeachingSession, TeachingHoursSummary } from './session';

export class TeachingHoursBalance {
  private readonly remainingMinutes: number;

  constructor(
    private readonly classId: string,
    private readonly courseId: string,
    private readonly plannedMinutes: number,
    private readonly scheduledMinutes: number,
  ) {
    if (scheduledMinutes > plannedMinutes) {
      throw error('TEACHING_SESSION_HOURS_EXCEEDED');
    }
    this.remainingMinutes = plannedMinutes - scheduledMinutes;
  }

  allocate(session: TeachingSession): TeachingHoursBalance {
    return new TeachingHoursBalance(
      this.classId,
      this.courseId,
      this.plannedMinutes,
      session.addDurationTo(this.scheduledMinutes),
    );
  }

  toSummary(): TeachingHoursSummary {
    return {
      classId: this.classId,
      courseId: this.courseId,
      plannedMinutes: this.plannedMinutes,
      scheduledMinutes: this.scheduledMinutes,
      remainingMinutes: this.remainingMinutes,
    };
  }
}

export class TeachingHoursService {
  calculateBalance(
    classId: string,
    courseId: string,
    plannedMinutes: number,
    activeClassSessions: ReadonlyArray<TeachingSession>,
  ): TeachingHoursBalance {
    const scheduledMinutes = activeClassSessions.reduce(
      (total, session) =>
        session.addDurationForTeaching(classId, courseId, total),
      0,
    );
    return new TeachingHoursBalance(
      classId,
      courseId,
      plannedMinutes,
      scheduledMinutes,
    );
  }

  calculateBalanceExcluding(
    excludedSession: TeachingSession,
    classId: string,
    courseId: string,
    plannedMinutes: number,
    activeClassSessions: ReadonlyArray<TeachingSession>,
  ): TeachingHoursBalance {
    const otherSessions = activeClassSessions.filter(
      (existing) => !existing.hasSameIdAs(excludedSession),
    );
    return this.calculateBalance(
      classId,
      courseId,
      plannedMinutes,
      otherSessions,
    );
  }
}
