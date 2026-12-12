import { SchoolClass, SchoolClassRepository } from './school-class';

export class GetSchoolClass {
  constructor(private readonly classes: SchoolClassRepository) {}

  execute(id: string): Promise<SchoolClass> {
    return this.classes.getById(id);
  }
}
