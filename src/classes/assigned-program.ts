import { erreur } from '../commun/erreurs/catalogue-erreurs';

export interface ProgramCatalog {
  ensureExists(programId: string): Promise<void>;
}

export interface AssignedProgram {
  assign(programId: string): AssignedProgram;
  unassign(): AssignedProgram;
  matches(programId: string): boolean;
  fold<T>(whenUnassigned: () => T, whenAssigned: (programId: string) => T): T;
}

export class NoAssignedProgram implements AssignedProgram {
  assign(programId: string): AssignedProgram {
    return new ProgramAssignment(programId);
  }

  unassign(): AssignedProgram {
    throw erreur('CLASSE_SANS_PROGRAMME');
  }

  matches(): boolean {
    return false;
  }

  fold<T>(whenUnassigned: () => T): T {
    return whenUnassigned();
  }
}

export class ProgramAssignment implements AssignedProgram {
  constructor(private readonly programId: string) {}

  assign(): AssignedProgram {
    throw erreur('CLASSE_A_DEJA_UN_PROGRAMME');
  }

  unassign(): AssignedProgram {
    return new NoAssignedProgram();
  }

  matches(programId: string): boolean {
    return this.programId === programId;
  }

  fold<T>(_whenUnassigned: () => T, whenAssigned: (programId: string) => T): T {
    return whenAssigned(this.programId);
  }
}
