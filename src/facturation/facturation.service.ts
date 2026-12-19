import { Injectable } from '@nestjs/common';
import { CoursesRepository } from '../courses/courses.repository';
import { ClockingRepository } from '../pointages/clocking.repository';
import { TeachersRepository } from '../professeurs/professeurs.repository';

export interface BillingLine {
  clockingId: string;
  clockingDate: string;
  affectationId: string;
  teacherId: string;
  teacherFirstName: string;
  teacherLastName: string;
  courseId: string;
  courseTitle: string;
  durationMinutes: number;
  hourlyRate: number;
  amountFcfa: number;
}

export interface TeacherBillingSummary {
  teacherId: string;
  teacherFirstName: string;
  teacherLastName: string;
  lines: BillingLine[];
  totalAmountFcfa: number;
  totalMinutes: number;
}

@Injectable()
export class BillingService {
  constructor(
    private readonly clockings: ClockingRepository,
    private readonly courses: CoursesRepository,
    private readonly teachers: TeachersRepository,
  ) {}

  async computeForTeacher(
    teacherId: string,
    fromDate: string,
    toDate: string,
  ): Promise<TeacherBillingSummary> {
    const clockingList = await this.clockings.findByTeacher(
      teacherId,
      fromDate,
      toDate,
    );

    const teacher = await this.teachers.findActiveById(teacherId);
    const teacherFirstName = teacher?.user?.firstName ?? '';
    const teacherLastName = teacher?.user?.lastName ?? '';

    const lines = await this.buildLines(
      clockingList,
      teacherFirstName,
      teacherLastName,
    );

    return {
      teacherId,
      teacherFirstName,
      teacherLastName,
      lines,
      totalAmountFcfa: lines.reduce((sum, l) => sum + l.amountFcfa, 0),
      totalMinutes: lines.reduce((sum, l) => sum + l.durationMinutes, 0),
    };
  }

  async computeAll(
    fromDate: string,
    toDate: string,
  ): Promise<TeacherBillingSummary[]> {
    const clockingList = await this.clockings.findAll(fromDate, toDate);

    // Group by teacherId
    const byTeacher = new Map<string, typeof clockingList>();
    for (const c of clockingList) {
      const existing = byTeacher.get(c.teacherId) ?? [];
      existing.push(c);
      byTeacher.set(c.teacherId, existing);
    }

    const summaries: TeacherBillingSummary[] = [];
    for (const [tid, tClockings] of byTeacher) {
      const firstName = tClockings[0]?.affectation?.teacher?.user?.firstName ?? '';
      const lastName = tClockings[0]?.affectation?.teacher?.user?.lastName ?? '';
      const lines = await this.buildLines(tClockings, firstName, lastName);
      summaries.push({
        teacherId: tid,
        teacherFirstName: firstName,
        teacherLastName: lastName,
        lines,
        totalAmountFcfa: lines.reduce((sum, l) => sum + l.amountFcfa, 0),
        totalMinutes: lines.reduce((sum, l) => sum + l.durationMinutes, 0),
      });
    }

    return summaries.sort((a, b) =>
      `${a.teacherLastName} ${a.teacherFirstName}`.localeCompare(
        `${b.teacherLastName} ${b.teacherFirstName}`,
      ),
    );
  }

  private async buildLines(
    clockingList: Awaited<ReturnType<ClockingRepository['findByTeacher']>>,
    teacherFirstName: string,
    teacherLastName: string,
  ): Promise<BillingLine[]> {
    if (clockingList.length === 0) return [];

    // Collect unique course IDs
    const courseIds = [
      ...new Set(
        clockingList.map((c) => Number(c.affectation?.courseId)).filter(Boolean),
      ),
    ];
    const courseList = courseIds.length
      ? await this.courses.findActiveByIds(courseIds)
      : [];
    const courseMap = new Map(courseList.map((c) => [String(c.id), c]));

    return clockingList.map((clocking) => {
      const aff = clocking.affectation;
      const course = courseMap.get(aff?.courseId ?? '');
      const durationMinutes = aff?.durationMinutes ?? 0;
      const hourlyRate = course?.hourlyRate ?? 0;
      const amountFcfa = Math.round((durationMinutes / 60) * hourlyRate);

      return {
        clockingId: clocking.id,
        clockingDate: clocking.clockingDate,
        affectationId: clocking.affectationId,
        teacherId: clocking.teacherId,
        teacherFirstName,
        teacherLastName,
        courseId: aff?.courseId ?? '',
        courseTitle: course?.title ?? `Cours ${aff?.courseId ?? '?'}`,
        durationMinutes,
        hourlyRate,
        amountFcfa,
      };
    });
  }
}
