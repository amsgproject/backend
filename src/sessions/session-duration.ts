export const DEFAULT_SESSION_DURATION_MINUTES = 120;

export interface SessionDurationChoice {
  resolve(): number;
}

export class DefaultSessionDuration implements SessionDurationChoice {
  resolve(): number {
    return DEFAULT_SESSION_DURATION_MINUTES;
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
}

export class KeepSessionDuration implements SessionDurationUpdate {
  resolveFrom(currentMinutes: number): number {
    return currentMinutes;
  }
}

export class ReplaceSessionDuration implements SessionDurationUpdate {
  constructor(private readonly minutes: number) {}

  resolveFrom(): number {
    return this.minutes;
  }
}
