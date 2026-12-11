import { AssignedProgram } from './assigned-program';
import { SchoolClassRepository } from './school-class';

export class GetClassProgram {
  constructor(private readonly classes: SchoolClassRepository) {}

  async execute(classId: string): Promise<AssignedProgram> {
    const schoolClass = await this.classes.getById(classId);
    return schoolClass.toView().assignedProgram;
  }
}
