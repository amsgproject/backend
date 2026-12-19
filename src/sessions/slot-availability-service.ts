import { error } from '../commun/erreurs/catalogue-erreurs';
import { TeachingSession } from './session';

export interface SlotAvailabilityRule {
  ensureAvailableFor(candidate: TeachingSession): void;
}

export class ClassSlotAvailabilityRule implements SlotAvailabilityRule {
  constructor(private readonly activeClassSessions: ReadonlyArray<TeachingSession>) {}

  ensureAvailableFor(candidate: TeachingSession): void {
    if (
      this.activeClassSessions.some((existing) =>
        existing.conflictsWith(candidate),
      )
    ) {
      throw error('TEACHING_SESSION_OVERLAP');
    }
  }
}

export class TeacherSlotAvailabilityRule implements SlotAvailabilityRule {
  constructor(private readonly activeTeacherSessions: ReadonlyArray<TeachingSession>) {}

  ensureAvailableFor(candidate: TeachingSession): void {
    if (
      this.activeTeacherSessions.some((existing) =>
        existing.conflictsWith(candidate),
      )
    ) {
      throw error('PROFESSEUR_CHEVAUCHEMENT_HORAIRE');
    }
  }
}

export class SlotAvailabilityService {
  ensureAvailable(
    candidate: TeachingSession,
    rules: ReadonlyArray<SlotAvailabilityRule>,
  ): void {
    rules.forEach((rule) => rule.ensureAvailableFor(candidate));
  }
}
