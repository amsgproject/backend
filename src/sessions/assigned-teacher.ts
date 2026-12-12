import { error } from '../commun/erreurs/catalogue-erreurs';

export interface TeacherCatalog {
  ensureActiveTeacherExists(teacherId: string): Promise<void>;
}

export class UnavailableTeacherCatalog implements TeacherCatalog {
  ensureActiveTeacherExists(): Promise<void> {
    return Promise.reject(error('PROFESSEUR_INTROUVABLE'));
  }
}

export interface AssignedTeacher {
  assign(teacherId: string): AssignedTeacher;
  unassign(): AssignedTeacher;
  matches(teacherId: string): boolean;
  fold<T>(whenUnassigned: () => T, whenAssigned: (teacherId: string) => T): T;
}

export class NoAssignedTeacher implements AssignedTeacher {
  assign(teacherId: string): AssignedTeacher {
    return new TeacherAssignment(teacherId);
  }

  unassign(): AssignedTeacher {
    throw error('SEANCE_SANS_PROFESSEUR');
  }

  matches(): boolean {
    return false;
  }

  fold<T>(whenUnassigned: () => T): T {
    return whenUnassigned();
  }
}

export class TeacherAssignment implements AssignedTeacher {
  constructor(private readonly teacherId: string) {}

  assign(): AssignedTeacher {
    throw error('SEANCE_A_DEJA_UN_PROFESSEUR');
  }

  unassign(): AssignedTeacher {
    return new NoAssignedTeacher();
  }

  matches(teacherId: string): boolean {
    return this.teacherId === teacherId;
  }

  fold<T>(_whenUnassigned: () => T, whenAssigned: (teacherId: string) => T): T {
    return whenAssigned(this.teacherId);
  }
}
