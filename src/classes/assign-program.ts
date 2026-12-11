import { ProgramCatalog } from './assigned-program';
import { SchoolClass, SchoolClassRepository } from './school-class';

export class AssignProgram {
  constructor(
    private readonly classes: SchoolClassRepository,
    private readonly programs: ProgramCatalog,
  ) {}

  async execute(classId: string, programId: string): Promise<SchoolClass> {
    const schoolClass = await this.classes.getById(classId);
    await this.programs.ensureExists(programId);
    const assigned = schoolClass.assignProgram(programId);
    await this.classes.save(assigned);
    return assigned;
  }
}
