import { Injectable } from '@nestjs/common';
import { TerminalsService } from '../bornes/bornes.service';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { isUniquenessViolation } from '../commun/erreurs/erreurs';
import { Clock } from '../commun/temps/horloge';
import { SettingsService } from '../parametres/parametres.service';
import {
  CLOCKING_WINDOW_BEFORE,
  CLOCKING_WINDOW_AFTER,
} from '../parametres/parametres-pointage';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { AffectationsRepository } from '../affectations/affectations.repository';
import { AcademicYearsService } from '../annees-scolaires/annees-scolaires.service';
import { ClockingRepository } from './clocking.repository';
import { ClockingGateway } from './clocking.gateway';
import { timeToMinutes } from '../affectations/domain/overlap';
import { ClockInResult, ClockingDetailType, ClockingsPage } from './pointage.graphql-types';

@Injectable()
export class ClockingService {
  constructor(
    private readonly terminals: TerminalsService,
    private readonly teachers: TeachersRepository,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly affectations: AffectationsRepository,
    private readonly academicYears: AcademicYearsService,
    private readonly clockings: ClockingRepository,
    private readonly gateway: ClockingGateway,
  ) {}

  async clockIn(userId: string, qrContent: string): Promise<ClockInResult> {
    const now = this.clock.now();
    try {
      const terminal = await this.terminals.verifyQr(qrContent);
      const [before, after] = await Promise.all([
        this.settings.get(CLOCKING_WINDOW_BEFORE),
        this.settings.get(CLOCKING_WINDOW_AFTER),
      ]);

      const teacher = await this.teachers.findByUserId(userId);
      if (!teacher) throw error('PROFESSEUR_INTROUVABLE');
      const activeTeacher = await this.teachers.findActiveById(teacher.id);
      if (!activeTeacher) throw error('PROFESSEUR_INTROUVABLE');

      const activeYear = await this.academicYears.getActive();

      // ISO weekday: 1=Monday … 7=Sunday → cours du lundi au samedi, aucun le dimanche
      const jsDay = now.getDay(); // 0=Sunday
      const isoDay = jsDay === 0 ? 7 : jsDay;

      if (isoDay > 6) throw error('POINTAGE_AUCUNE_SEANCE');

      // All weekly affectations for this teacher, today's weekday
      const slots = await this.affectations.findByYearAndDay(activeYear.id, isoDay);
      const teacherSlots = slots.filter((s) => s.teacherId === teacher.id);

      if (teacherSlots.length === 0) throw error('POINTAGE_AUCUNE_SEANCE');

      const dateStr = now.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
      const nowMs = now.getTime();

      // Find eligible slot: within [startTime - before, startTime + after] and not already clocked
      const eligible = teacherSlots
        .map((slot) => {
          const startMs = Date.parse(`${dateStr}T${slot.startTime}:00.000Z`);
          return { slot, startMs };
        })
        .filter(
          ({ startMs }) =>
            nowMs >= startMs - before * 60_000 &&
            nowMs <= startMs + after * 60_000,
        )
        .sort((a, b) => Math.abs(a.startMs - nowMs) - Math.abs(b.startMs - nowMs));

      if (eligible.length === 0) {
        // Check if any slot is "in progress but window closed"
        const inProgress = teacherSlots.some(({ startTime, durationMinutes }) => {
          const startMs = Date.parse(`${dateStr}T${startTime}:00.000Z`);
          return nowMs >= startMs - before * 60_000 && nowMs < startMs + durationMinutes * 60_000;
        });
        throw error(inProgress ? 'POINTAGE_HORS_CRENEAU' : 'POINTAGE_AUCUNE_SEANCE');
      }

      // Find first eligible not yet clocked
      let selected: (typeof eligible)[number] | undefined;
      for (const candidate of eligible) {
        const existing = await this.clockings.findByAffectationAndDate(
          candidate.slot.id,
          dateStr,
        );
        if (!existing) {
          selected = candidate;
          break;
        }
      }

      if (!selected) throw error('POINTAGE_DEJA_EFFECTUE');

      const clocking = await this.clockings.save({
        affectationId: selected.slot.id,
        teacherId: teacher.id,
        terminalId: terminal.id,
        clockingDate: dateStr,
        recordedAt: now,
      });

      // Push real-time notification to the terminal screen via WebSocket
      this.gateway.notifyTerminal(terminal.id, {
        teacherName: `${activeTeacher.user?.firstName ?? ''} ${activeTeacher.user?.lastName ?? ''}`.trim(),
        startTime: selected.slot.startTime,
        recordedAt: now.toISOString(),
      });

      return {
        accepted: true,
        rejectionCode: null,
        message: 'Votre arrivée a été enregistrée.',
        clocking,
      };
    } catch (caught: unknown) {
      const failure = isUniquenessViolation(caught)
        ? error('POINTAGE_DEJA_EFFECTUE')
        : caught;
      if (!(failure instanceof Error)) throw failure;
      const response = (failure as any).response;
      if (!response || !('code' in response) || !('message' in response)) throw failure;
      const code = String(response.code);
      if (
        ![
          'PROFESSEUR_INTROUVABLE',
          'TERMINAL_QR_INVALID',
          'POINTAGE_DEJA_EFFECTUE',
          'POINTAGE_HORS_CRENEAU',
          'POINTAGE_AUCUNE_SEANCE',
        ].includes(code)
      )
        throw failure;
      return {
        accepted: false,
        rejectionCode: code,
        message: String(response.message),
        clocking: null,
      };
    }
  }

  async listAll(
    fromDate: string,
    toDate: string,
    teacherId?: string,
  ): Promise<ClockingDetailType[]> {
    const all = await this.clockings.findAll(fromDate, toDate, teacherId);
    return all.map((c) => ({
      id: c.id,
      affectationId: c.affectationId,
      teacherId: c.teacherId,
      terminalId: c.terminalId,
      clockingDate: c.clockingDate,
      recordedAt: c.recordedAt,
      teacherFirstName: c.affectation?.teacher?.user?.firstName ?? '',
      teacherLastName: c.affectation?.teacher?.user?.lastName ?? '',
      courseId: c.affectation?.courseId ?? '',
      startTime: c.affectation?.startTime ?? '',
      durationMinutes: c.affectation?.durationMinutes ?? 0,
      roomName: c.affectation?.room?.name ?? '',
    }));
  }

  async listMine(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<ClockingsPage> {
    const teacher = await this.teachers.findByUserId(userId);
    if (!teacher || !(await this.teachers.findActiveById(teacher.id)))
      throw error('PROFESSEUR_INTROUVABLE');

    // Build date range: last 30 days by default for pagination
    const to = new Date();
    const from = new Date(to);
    from.setDate(from.getDate() - 365);
    const fromStr = from.toISOString().slice(0, 10);
    const toStr = to.toISOString().slice(0, 10);

    const all = await this.clockings.findByTeacher(teacher.id, fromStr, toStr);
    const total = all.length;
    const elements = all.slice((page - 1) * pageSize, page * pageSize);
    return { elements: elements as any, total };
  }
}
