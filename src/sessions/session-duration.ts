import { error } from '../commun/erreurs/catalogue-erreurs';

/** Durées d'une séance, lues dans le paramétrage de l'école. */
export interface TeachingSessionDurationPolicy {
  minimumMinutes(): Promise<number>;
  defaultMinutes(): Promise<number>;
}

export class MinimumDuration {
  constructor(private readonly minutes: number) {}

  ensureMetBy(durationMinutes: number): void {
    if (durationMinutes < this.minutes) {
      throw error('TEACHING_SESSION_DURATION_TOO_SHORT');
    }
  }
}

export interface SessionDurationChoice {
  resolve(defaultMinutes: number): number;
}

export class DefaultSessionDuration implements SessionDurationChoice {
  resolve(defaultMinutes: number): number {
    return defaultMinutes;
  }
}

export class CustomSessionDuration implements SessionDurationChoice {
  constructor(private readonly minutes: number) {}

  resolve(): number {
    return this.minutes;
  }
}

export interface SessionDurationUpdate {
  resolveFrom(currentMinutes: number): number;
  ensureAllowedBy(minimum: MinimumDuration): void;
}

export class KeepSessionDuration implements SessionDurationUpdate {
  resolveFrom(currentMinutes: number): number {
    return currentMinutes;
  }

  ensureAllowedBy(): void {
    // Garder la durée actuelle reste permis même si le minimum a été relevé depuis.
  }
}

export class ReplaceSessionDuration implements SessionDurationUpdate {
  constructor(private readonly minutes: number) {}

  resolveFrom(): number {
    return this.minutes;
  }

  ensureAllowedBy(minimum: MinimumDuration): void {
    minimum.ensureMetBy(this.minutes);
  }
}
