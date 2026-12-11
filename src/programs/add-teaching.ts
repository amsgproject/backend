import { CourseCatalog } from './curriculum';
import { Program, ProgramRepository } from './program';

export class AddTeaching {
  constructor(
    private readonly programs: ProgramRepository,
    private readonly courseCatalog: CourseCatalog,
  ) {}

  async execute(
    programId: string,
    courseId: string,
    annualHours: number,
  ): Promise<Program> {
    const program = await this.programs.getById(programId);
    const updated = program.addTeaching(courseId, annualHours);
    await this.courseCatalog.ensureExists(courseId);
    await this.programs.save(updated);
    return updated;
  }
}
