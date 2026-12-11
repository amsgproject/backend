import { SchoolClass, SchoolClassRepository } from './school-class';

export class UnassignProgram {
  constructor(private readonly classes: SchoolClassRepository) {}

  async execute(classId: string): Promise<SchoolClass> {
    const schoolClass = await this.classes.getById(classId);
    const unassigned = schoolClass.unassignProgram();
    await this.classes.save(unassigned);
    return unassigned;
  }
}
