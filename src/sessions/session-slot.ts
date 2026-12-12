import { error } from '../commun/erreurs/catalogue-erreurs';
import { SessionDurationUpdate } from './session-duration';

const MINUTES_PER_HOUR = 60;
const MINUTES_PER_DAY = 1440;
const MINIMUM_DURATION_MINUTES = 120;
const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}$/;
const TIME_24H_PATTERN = /^\d{2}:\d{2}$/;

export interface SessionSlotView {
  readonly date: string;
  readonly startTime: string;
  readonly durationMinutes: number;
}

export class SessionSlot {
  private readonly date: string;
  private readonly startTime: string;
  private readonly durationMinutes: number;
  private readonly startMinutes: number;
  private readonly endMinutes: number;

  constructor(date: string, startTime: string, durationMinutes: number) {
    if (!ISO_DATE_PATTERN.test(date)) {
      throw error('SEANCE_DATE_INVALIDE');
    }
    const [year, month, day] = date.split('-').map((part) => Number(part));
    const parsedDate = new Date(Date.UTC(year, month - 1, day));
    if (parsedDate.getUTCMonth() !== month - 1) {
      throw error('SEANCE_DATE_INVALIDE');
    }

    if (!TIME_24H_PATTERN.test(startTime)) {
      throw error('SEANCE_HEURE_DEBUT_INVALIDE');
    }
    const [hours, minutes] = startTime.split(':').map((part) => Number(part));
    if (hours > 23 || minutes > 59) {
      throw error('SEANCE_HEURE_DEBUT_INVALIDE');
    }

    if (
      !Number.isInteger(durationMinutes) ||
      durationMinutes < MINIMUM_DURATION_MINUTES
    ) {
      throw error('SEANCE_DUREE_INVALIDE');
    }

    const startMinutes = hours * MINUTES_PER_HOUR + minutes;
    const endMinutes = startMinutes + durationMinutes;
    if (endMinutes > MINUTES_PER_DAY) {
      throw error('SEANCE_DEBORDEMENT_JOUR');
    }

    this.date = date;
    this.startTime = startTime;
    this.durationMinutes = durationMinutes;
    this.startMinutes = startMinutes;
    this.endMinutes = endMinutes;
  }

  overlapsWith(other: SessionSlot): boolean {
    return (
      this.date === other.date &&
      this.startMinutes < other.endMinutes &&
      this.endMinutes > other.startMinutes
    );
  }

  compareChronologically(other: SessionSlot): number {
    const dateOrder = this.date.localeCompare(other.date);
    return dateOrder !== 0 ? dateOrder : this.startMinutes - other.startMinutes;
  }

  reschedule(
    date: string,
    startTime: string,
    durationUpdate: SessionDurationUpdate,
  ): SessionSlot {
    return new SessionSlot(
      date,
      startTime,
      durationUpdate.resolveFrom(this.durationMinutes),
    );
  }

  addDurationTo(totalMinutes: number): number {
    return totalMinutes + this.durationMinutes;
  }

  toView(): SessionSlotView {
    return {
      date: this.date,
      startTime: this.startTime,
      durationMinutes: this.durationMinutes,
    };
  }
}
