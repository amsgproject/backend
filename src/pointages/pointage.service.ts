import { HttpException, Injectable } from '@nestjs/common';
import { DataSource, In } from 'typeorm';
import { TerminalsService } from '../bornes/bornes.service';
import { Terminal, TerminalStatus } from '../bornes/entities/borne.entity';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { isUniquenessViolation } from '../commun/erreurs/erreurs';
import { Clock } from '../commun/temps/horloge';
import { Role } from '../commun/auth/role.enum';
import { SettingsService } from '../parametres/parametres.service';
import {
  CLOCKING_WINDOW_AFTER,
  CLOCKING_WINDOW_BEFORE,
} from '../parametres/parametres-pointage';
import { Teacher } from '../professeurs/entities/professeur.entity';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { SessionOrmEntity } from '../sessions/persistence/session.orm-entity';
import { ClockingEntity, ClockingAttemptEntity } from './pointage.entity';
import { ClockingWindow } from './clocking-window';
import { ClockInResult, ClockingsPage } from './pointage.graphql-types';

@Injectable()
export class ClockingService {
  constructor(
    private readonly terminals: TerminalsService,
    private readonly teachers: TeachersRepository,
    private readonly settings: SettingsService,
    private readonly clock: Clock,
    private readonly dataSource: DataSource,
  ) {}

  async clockIn(userId: string, qrContent: string): Promise<ClockInResult> {
    const now = this.clock.now();
    try {
      const terminal = await this.terminals.verifyQr(qrContent);
      const [before, after] = await Promise.all([
        this.settings.get(CLOCKING_WINDOW_BEFORE),
        this.settings.get(CLOCKING_WINDOW_AFTER),
      ]);
      const clocking = await this.dataSource.transaction(async (manager) => {
        const user = await manager.getRepository(User).findOne({
          where: { id: userId, active: true, role: Role.TEACHER },
          lock: { mode: 'pessimistic_write' },
        });
        if (!user) throw error('PROFESSEUR_INTROUVABLE');
        const teacher = await manager
          .getRepository(Teacher)
          .findOne({ where: { userId }, lock: { mode: 'pessimistic_write' } });
        if (!teacher) throw error('PROFESSEUR_INTROUVABLE');
        const activeTerminal = await manager.getRepository(Terminal).findOne({
          where: { id: terminal.id, status: TerminalStatus.ACTIVE },
          lock: { mode: 'pessimistic_read' },
        });
        if (!activeTerminal) throw error('TERMINAL_QR_INVALID');
        const dates = [-1, 0, 1].map((offset) =>
          new Date(now.getTime() + offset * 86_400_000)
            .toISOString()
            .slice(0, 10),
        );
        const sessions = await manager
          .getRepository(SessionOrmEntity)
          .createQueryBuilder('session')
          .where('session.teacherId = :teacherId', { teacherId: teacher.id })
          .andWhere('session.date IN (:...dates)', { dates })
          .orderBy('session.id', 'ASC')
          .setLock('pessimistic_write')
          .getMany();
        const punches =
          sessions.length === 0
            ? []
            : await manager.getRepository(ClockingEntity).find({
                where: {
                  sessionId: In(sessions.map((session) => session.id)),
                },
              });
        const selected = new ClockingWindow(before, after).choose(
          sessions,
          punches.map((punch) => punch.sessionId),
          now.getTime(),
        );
        return manager.getRepository(ClockingEntity).save({
          sessionId: selected.id,
          teacherId: teacher.id,
          terminalId: terminal.id,
          recordedAt: now,
          scheduledMinutes: selected.durationMinutes,
          creditedMinutes: selected.durationMinutes,
          cancelledAt: null,
        });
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
      if (!(failure instanceof HttpException)) throw failure;
      const response = failure.getResponse();
      if (
        typeof response !== 'object' ||
        !('code' in response) ||
        !('message' in response)
      )
        throw failure;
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
      await this.dataSource
        .getRepository(ClockingAttemptEntity)
        .save({ userId, recordedAt: now, rejectionCode: code });
      return {
        accepted: false,
        rejectionCode: code,
        message: String(response.message),
        clocking: null,
      };
    }
  }

  async listMine(
    userId: string,
    page: number,
    pageSize: number,
  ): Promise<ClockingsPage> {
    const teacher = await this.teachers.findByUserId(userId);
    if (!teacher || !(await this.teachers.findActiveById(teacher.id)))
      throw error('PROFESSEUR_INTROUVABLE');
    const [elements, total] = await this.dataSource
      .getRepository(ClockingEntity)
      .findAndCount({
        where: { teacherId: teacher.id },
        order: { recordedAt: 'DESC', id: 'DESC' },
        skip: (page - 1) * pageSize,
        take: pageSize,
      });
    return { elements, total };
  }
}
