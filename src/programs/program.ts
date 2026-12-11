import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { Curriculum, TeachingView } from './curriculum';
import { ProgramDescription } from './program-description';

export interface ProgramPage {
  readonly elements: ReadonlyArray<Program>;
  readonly total: number;
}

export interface ProgramRepository {
  findAll(): Promise<ReadonlyArray<Program>>;
  findPage(page: number, pageSize: number): Promise<ProgramPage>;
  getById(id: string): Promise<Program>;
  save(program: Program): Promise<void>;
  delete(id: string): Promise<void>;
}

export interface TeachingsBatchLoader {
  findTeachingsByProgramIds(
    programIds: ReadonlyArray<string>,
  ): Promise<ReadonlyMap<string, ReadonlyArray<TeachingView>>>;
}

export interface IdGenerator {
  next(): string;
}

export interface ProgramView {
  readonly id: string;
  readonly title: string;
  readonly description: ProgramDescription;
  readonly teachings: ReadonlyArray<TeachingView>;
}

export class Program {
  private readonly id: string;
  private readonly title: string;
  private readonly description: ProgramDescription;
  private readonly curriculum: Curriculum;

  constructor(
    id: string,
    title: string,
    description: ProgramDescription,
    curriculum: Curriculum,
  ) {
    const trimmedTitle = title.trim();
    if (trimmedTitle.length === 0) {
      throw erreur('LIBELLE_PROGRAMME_INVALIDE');
    }

    this.id = id;
    this.title = trimmedTitle;
    this.description = description;
    this.curriculum = curriculum;
  }

  hasId(id: string): boolean {
    return this.id === id;
  }

  hasSameIdAs(other: Program): boolean {
    return other.hasId(this.id);
  }

  addTeaching(courseId: string, annualHours: number): Program {
    return new Program(
      this.id,
      this.title,
      this.description,
      this.curriculum.add(courseId, annualHours),
    );
  }

  updateTeachingHours(courseId: string, annualHours: number): Program {
    return new Program(
      this.id,
      this.title,
      this.description,
      this.curriculum.updateHours(courseId, annualHours),
    );
  }

  removeTeaching(courseId: string): Program {
    return new Program(
      this.id,
      this.title,
      this.description,
      this.curriculum.remove(courseId),
    );
  }

  updateDetails(title: string, description: ProgramDescription): Program {
    return new Program(this.id, title, description, this.curriculum);
  }

  toView(): ProgramView {
    return {
      id: this.id,
      title: this.title,
      description: this.description,
      teachings: this.curriculum.toView(),
    };
  }
}
