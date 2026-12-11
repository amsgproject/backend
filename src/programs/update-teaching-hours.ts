import { Program, ProgramRepository } from './program';

export class UpdateTeachingHours {
  constructor(private readonly programs: ProgramRepository) {}

  async execute(
    programId: string,
    courseId: string,
    annualHours: number,
  ): Promise<Program> {
    const program = await this.programs.getById(programId);
    const updated = program.updateTeachingHours(courseId, annualHours);
    await this.programs.save(updated);
    return updated;
  }
}
