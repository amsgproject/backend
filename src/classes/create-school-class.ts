import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { NoAssignedProgram } from './assigned-program';
import { ClassDescription } from './class-description';
import {
  ClassIdGenerator,
  SchoolClass,
  SchoolClassRepository,
} from './school-class';

export class CreateSchoolClass {
  constructor(
    private readonly classes: SchoolClassRepository,
    private readonly idGenerator: ClassIdGenerator,
  ) {}

  async execute(
    name: string,
    description: ClassDescription,
  ): Promise<SchoolClass> {
    const trimmedName = name.trim();
    if (trimmedName.length === 0) {
      throw erreur('CLASSE_NOM_INVALIDE');
    }
    if (await this.classes.existsByName(trimmedName)) {
      throw erreur('CLASSE_NOM_DEJA_UTILISE');
    }

    const schoolClass = new SchoolClass(
      this.idGenerator.next(),
      trimmedName,
      description,
      new NoAssignedProgram(),
    );
    await this.classes.save(schoolClass);
    return schoolClass;
  }
}
