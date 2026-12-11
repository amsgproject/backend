import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { CourseCatalog, TeachingView } from './curriculum';
import {
  IdGenerator,
  Program,
  ProgramPage,
  ProgramRepository,
  TeachingsBatchLoader,
} from './program';

export class InMemoryProgramRepository
  implements ProgramRepository, TeachingsBatchLoader
{
  private programs: ReadonlyArray<Program> = [];
  private readonly deletedIds = new Set<string>();

  findAll(): Promise<ReadonlyArray<Program>> {
    return Promise.resolve(this.activePrograms());
  }

  findPage(page: number, pageSize: number): Promise<ProgramPage> {
    const active = this.activePrograms();
    const start = (page - 1) * pageSize;
    return Promise.resolve({
      elements: active.slice(start, start + pageSize),
      total: active.length,
    });
  }

  findTeachingsByProgramIds(
    programIds: ReadonlyArray<string>,
  ): Promise<ReadonlyMap<string, ReadonlyArray<TeachingView>>> {
    const active = this.activePrograms();
    const entries = programIds.map((programId) => {
      const matching = active.filter((program) => program.hasId(programId));
      const teachings =
        matching.length > 0 ? matching[0].toView().teachings : [];
      return [programId, teachings] as const;
    });
    return Promise.resolve(new Map(entries));
  }

  getById(id: string): Promise<Program> {
    const matching = this.activePrograms().filter((program) =>
      program.hasId(id),
    );
    if (matching.length === 0) {
      return Promise.reject(erreur('PROGRAMME_INTROUVABLE'));
    }
    return Promise.resolve(matching[0]);
  }

  save(program: Program): Promise<void> {
    const exists = this.programs.some((existing) =>
      existing.hasSameIdAs(program),
    );
    this.programs = exists
      ? this.programs.map((existing) =>
          existing.hasSameIdAs(program) ? program : existing,
        )
      : [...this.programs, program];
    return Promise.resolve();
  }

  delete(id: string): Promise<void> {
    this.deletedIds.add(id);
    return Promise.resolve();
  }

  private activePrograms(): ReadonlyArray<Program> {
    return this.programs.filter(
      (program) =>
        ![...this.deletedIds].some((deletedId) => program.hasId(deletedId)),
    );
  }
}

export class InMemoryCourseCatalog implements CourseCatalog {
  private readonly existingCourseIds: ReadonlySet<string>;

  constructor(courseIds: ReadonlyArray<string>) {
    this.existingCourseIds = new Set(courseIds);
  }

  ensureExists(courseId: string): Promise<void> {
    if (!this.existingCourseIds.has(courseId)) {
      return Promise.reject(erreur('MATIERE_INTROUVABLE'));
    }
    return Promise.resolve();
  }
}

export class SequentialIdGenerator implements IdGenerator {
  private counter = 0;

  next(): string {
    this.counter += 1;
    return `program-${this.counter}`;
  }
}
