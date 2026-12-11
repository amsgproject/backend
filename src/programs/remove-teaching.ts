import { Program, ProgramRepository } from './program';

export class RemoveTeaching {
  constructor(private readonly programs: ProgramRepository) {}

  async execute(programId: string, courseId: string): Promise<Program> {
    const program = await this.programs.getById(programId);
    const updated = program.removeTeaching(courseId);
    await this.programs.save(updated);
    return updated;
  }
}
