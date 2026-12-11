import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { ClassDescription } from './class-description';
import { SchoolClass, SchoolClassRepository } from './school-class';

export class UpdateSchoolClass {
  constructor(private readonly classes: SchoolClassRepository) {}

  async execute(
    id: string,
    name: string,
    description: ClassDescription,
  ): Promise<SchoolClass> {
    const existing = await this.classes.getById(id);
    const updated = existing.updateDetails(name, description);
    if (await this.classes.existsByNameExcludingId(updated.toView().name, id)) {
      throw erreur('CLASSE_NOM_DEJA_UTILISE');
    }
    await this.classes.save(updated);
    return updated;
  }
}
