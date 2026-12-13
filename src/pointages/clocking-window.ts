import { error } from '../commun/erreurs/catalogue-erreurs';

export interface ClockingSession {
  readonly id: string;
  readonly date: string;
  readonly startTime: string;
  readonly durationMinutes: number;
}

export class ClockingWindow {
  constructor(
    private readonly before: number,
    private readonly after: number,
  ) {}

  choose<T extends ClockingSession>(
    sessions: readonly T[],
    recordedIds: readonly string[],
    now: number,
  ): T {
    const candidates = sessions.map((session) => ({
      session,
      start: Date.parse(`${session.date}T${session.startTime}:00.000Z`),
    }));
    const eligible = candidates
      .filter(
        ({ start }) =>
          now >= start - this.before * 60_000 &&
          now <= start + this.after * 60_000,
      )
      .sort(
        (a, b) =>
          Math.abs(a.start - now) - Math.abs(b.start - now) ||
          a.start - b.start ||
          a.session.id.localeCompare(b.session.id),
      );
    const selected = eligible.find(
      ({ session }) => !recordedIds.includes(session.id),
    );
    if (selected) return selected.session;
    if (eligible.length > 0) throw error('POINTAGE_DEJA_EFFECTUE');
    if (
      candidates.some(
        ({ session, start }) =>
          now >= start - this.before * 60_000 &&
          now < start + session.durationMinutes * 60_000,
      )
    )
      throw error('POINTAGE_HORS_CRENEAU');
    throw error('POINTAGE_AUCUNE_SEANCE');
  }
}
