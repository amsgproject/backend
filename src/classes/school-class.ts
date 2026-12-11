import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { AssignedProgram } from './assigned-program';
import { ClassDescription } from './class-description';

export interface SchoolClassPage {
  readonly elements: ReadonlyArray<SchoolClass>;
  readonly total: number;
}

export interface SchoolClassRepository {
  findPage(page: number, pageSize: number): Promise<SchoolClassPage>;
  findPageByProgramId(
    programId: string,
    page: number,
    pageSize: number,
  ): Promise<SchoolClassPage>;
  getById(id: string): Promise<SchoolClass>;
  existsByName(name: string): Promise<boolean>;
  existsByNameExcludingId(name: string, excludedId: string): Promise<boolean>;
  save(schoolClass: SchoolClass): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface ClassIdGenerator {
  next(): string;
}

export interface SchoolClassView {
  readonly id: string;
  readonly name: string;
  readonly description: ClassDescription;
  readonly assignedProgram: AssignedProgram;
}

export class SchoolClass {
  private readonly id: string;
  private readonly name: string;
  private readonly description: ClassDescription;
  private readonly assignedProgram: AssignedProgram;

  constructor(
    id: string,
    name: string,
    description: ClassDescription,
    assignedProgram: AssignedProgram,
  ) {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      throw erreur('CLASSE_NOM_INVALIDE');
    }

    this.id = id;
    this.name = trimmedName;
    this.description = description;
    this.assignedProgram = assignedProgram;
  }

  hasId(id: string): boolean {
    return this.id === id;
  }

  hasSameIdAs(other: SchoolClass): boolean {
    return other.hasId(this.id);
  }

  hasName(name: string): boolean {
    return this.name.toLowerCase() === name.trim().toLowerCase();
  }

  followsProgram(programId: string): boolean {
    return this.assignedProgram.matches(programId);
  }

  updateDetails(name: string, description: ClassDescription): SchoolClass {
    return new SchoolClass(this.id, name, description, this.assignedProgram);
  }

  assignProgram(programId: string): SchoolClass {
    return new SchoolClass(
      this.id,
      this.name,
      this.description,
      this.assignedProgram.assign(programId),
    );
  }

  unassignProgram(): SchoolClass {
    return new SchoolClass(
      this.id,
      this.name,
      this.description,
      this.assignedProgram.unassign(),
    );
  }

  toView(): SchoolClassView {
    return {
      id: this.id,
      name: this.name,
      description: this.description,
      assignedProgram: this.assignedProgram,
    };
  }
}
