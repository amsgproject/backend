export interface TeachingCredit {
  readonly teacherId: string;
  readonly creditedMinutes: number;
}

export interface TeachingCreditRepository {
  findForTeaching(classId: string, courseId: string): Promise<ReadonlyArray<TeachingCredit>>;
}

export interface TeachingCreditSummary {
  readonly classId: string;
  readonly courseId: string;
  readonly plannedMinutes: number;
  readonly creditedMinutes: number;
  readonly remainingMinutes: number;
}

export interface TeacherTeachingCreditSummary extends TeachingCreditSummary {
  readonly teacherId: string;
  readonly teacherCreditedMinutes: number;
}

export class TeachingCreditLedger {
  constructor(private readonly classId: string, private readonly courseId: string, private readonly plannedMinutes: number, private readonly credits: ReadonlyArray<TeachingCredit>) {}

  toSummary(): TeachingCreditSummary {
    const creditedMinutes = this.credits.reduce((total, credit) => total + credit.creditedMinutes, 0);
    return { classId: this.classId, courseId: this.courseId, plannedMinutes: this.plannedMinutes, creditedMinutes, remainingMinutes: this.plannedMinutes - creditedMinutes };
  }

  forTeacher(teacherId: string): TeacherTeachingCreditSummary {
    const teacherCreditedMinutes = this.credits.filter((credit) => credit.teacherId === teacherId).reduce((total, credit) => total + credit.creditedMinutes, 0);
    return { ...this.toSummary(), teacherId, teacherCreditedMinutes };
  }
}
