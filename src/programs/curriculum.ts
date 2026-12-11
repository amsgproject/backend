import { erreur } from '../commun/erreurs/catalogue-erreurs';

export interface CourseCatalog {
  ensureExists(courseId: string): Promise<void>;
}

export interface TeachingInput {
  readonly courseId: string;
  readonly annualHours: number;
}

export interface TeachingView {
  readonly courseId: string;
  readonly annualHours: number;
}

export class Teaching {
  private readonly courseId: string;
  private readonly annualHours: number;

  constructor(courseId: string, annualHours: number) {
    if (!Number.isInteger(annualHours) || annualHours <= 0) {
      throw erreur('VOLUME_HORAIRE_INVALIDE');
    }

    this.courseId = courseId;
    this.annualHours = annualHours;
  }

  isForCourse(courseId: string): boolean {
    return this.courseId === courseId;
  }

  hasSameCourseAs(other: Teaching): boolean {
    return other.isForCourse(this.courseId);
  }

  withAnnualHours(annualHours: number): Teaching {
    return new Teaching(this.courseId, annualHours);
  }

  verifyIn(courseCatalog: CourseCatalog): Promise<void> {
    return courseCatalog.ensureExists(this.courseId);
  }

  toView(): TeachingView {
    return {
      courseId: this.courseId,
      annualHours: this.annualHours,
    };
  }
}

export class Curriculum {
  private readonly teachings: ReadonlyArray<Teaching>;

  constructor(teachings: ReadonlyArray<Teaching>) {
    this.teachings = teachings.reduce<ReadonlyArray<Teaching>>(
      (uniqueTeachings, candidate) => {
        if (
          uniqueTeachings.some((existing) =>
            existing.hasSameCourseAs(candidate),
          )
        ) {
          throw erreur('MATIERE_DEJA_DANS_PROGRAMME');
        }
        return [...uniqueTeachings, candidate];
      },
      [],
    );
  }

  async verifyIn(courseCatalog: CourseCatalog): Promise<void> {
    await Promise.all(
      this.teachings.map((teaching) => teaching.verifyIn(courseCatalog)),
    );
  }

  add(courseId: string, annualHours: number): Curriculum {
    return new Curriculum([
      ...this.teachings,
      new Teaching(courseId, annualHours),
    ]);
  }

  updateHours(courseId: string, annualHours: number): Curriculum {
    if (!this.teachings.some((teaching) => teaching.isForCourse(courseId))) {
      throw erreur('MATIERE_ABSENTE_DU_PROGRAMME');
    }

    return new Curriculum(
      this.teachings.map((teaching) =>
        teaching.isForCourse(courseId)
          ? teaching.withAnnualHours(annualHours)
          : teaching,
      ),
    );
  }

  remove(courseId: string): Curriculum {
    if (!this.teachings.some((teaching) => teaching.isForCourse(courseId))) {
      throw erreur('MATIERE_ABSENTE_DU_PROGRAMME');
    }

    return new Curriculum(
      this.teachings.filter((teaching) => !teaching.isForCourse(courseId)),
    );
  }

  toView(): ReadonlyArray<TeachingView> {
    return this.teachings.map((teaching) => teaching.toView());
  }
}
