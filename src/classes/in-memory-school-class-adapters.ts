import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ProgramCatalog } from './assigned-program';
import {
  ClassIdGenerator,
  SchoolClass,
  SchoolClassPage,
  SchoolClassRepository,
} from './school-class';

export class InMemorySchoolClassRepository implements SchoolClassRepository {
  private classes: ReadonlyArray<SchoolClass> = [];
  private readonly deletedIds = new Set<string>();

  findPage(page: number, pageSize: number): Promise<SchoolClassPage> {
    const active = this.activeClasses();
    const start = (page - 1) * pageSize;
    return Promise.resolve({
      elements: active.slice(start, start + pageSize),
      total: active.length,
    });
  }

  findPageByProgramId(
    programId: string,
    page: number,
    pageSize: number,
  ): Promise<SchoolClassPage> {
    const following = this.activeClasses().filter((schoolClass) =>
      schoolClass.followsProgram(programId),
    );
    const start = (page - 1) * pageSize;
    return Promise.resolve({
      elements: following.slice(start, start + pageSize),
      total: following.length,
    });
  }

  getById(id: string): Promise<SchoolClass> {
    const matching = this.activeClasses().filter((schoolClass) =>
      schoolClass.hasId(id),
    );
    if (matching.length === 0) {
      return Promise.reject(erreur('CLASSE_INTROUVABLE'));
    }
    return Promise.resolve(matching[0]);
  }

  existsByName(name: string): Promise<boolean> {
    return Promise.resolve(
      this.activeClasses().some((schoolClass) => schoolClass.hasName(name)),
    );
  }

  existsByNameExcludingId(name: string, excludedId: string): Promise<boolean> {
    return Promise.resolve(
      this.activeClasses().some(
        (schoolClass) =>
          !schoolClass.hasId(excludedId) && schoolClass.hasName(name),
      ),
    );
  }

  save(schoolClass: SchoolClass): Promise<void> {
    const exists = this.classes.some((existing) =>
      existing.hasSameIdAs(schoolClass),
    );
    this.classes = exists
      ? this.classes.map((existing) =>
          existing.hasSameIdAs(schoolClass) ? schoolClass : existing,
        )
      : [...this.classes, schoolClass];
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.deletedIds.add(id);
    return Promise.resolve();
  }

  private activeClasses(): ReadonlyArray<SchoolClass> {
    return this.classes.filter(
      (schoolClass) =>
        ![...this.deletedIds].some((deletedId) => schoolClass.hasId(deletedId)),
    );
  }
}

export class InMemoryProgramCatalog implements ProgramCatalog {
  constructor(private readonly knownProgramIds: ReadonlyArray<string>) {}

  ensureExists(programId: string): Promise<void> {
    return this.knownProgramIds.includes(programId)
      ? Promise.resolve()
      : Promise.reject(erreur('PROGRAMME_INTROUVABLE'));
  }
}

export class SequentialClassIdGenerator implements ClassIdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `class-${this.counter}`;
  }
}
