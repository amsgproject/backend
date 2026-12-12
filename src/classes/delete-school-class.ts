import { SchoolClass, SchoolClassRepository } from './school-class';

export class DeleteSchoolClass {
  constructor(private readonly classes: SchoolClassRepository) {}

  async execute(id: string): Promise<SchoolClass> {
    const schoolClass = await this.classes.getById(id);
    await this.classes.delete(id);
    return schoolClass;
  }
}
