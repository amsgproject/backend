import { error } from '../commun/erreurs/catalogue-erreurs';
import { Session } from './session';

export interface SlotAvailabilityRule {
  ensureAvailableFor(candidate: Session): void;
}

export class ClassSlotAvailabilityRule implements SlotAvailabilityRule {
  constructor(private readonly activeClassSessions: ReadonlyArray<Session>) {}

  ensureAvailableFor(candidate: Session): void {
    if (
      this.activeClassSessions.some((existing) =>
        existing.conflictsWith(candidate),
      )
    ) {
      throw error('SEANCE_CHEVAUCHEMENT_HORAIRE');
    }
  }
}

export class TeacherSlotAvailabilityRule implements SlotAvailabilityRule {
  constructor(private readonly activeTeacherSessions: ReadonlyArray<Session>) {}

  ensureAvailableFor(candidate: Session): void {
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
    candidate: Session,
    rules: ReadonlyArray<SlotAvailabilityRule>,
  ): void {
    rules.forEach((rule) => rule.ensureAvailableFor(candidate));
  }
}
