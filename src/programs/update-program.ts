import { Program, ProgramRepository } from './program';
import { ProgramDescription } from './program-description';

export class UpdateProgram {
  constructor(private readonly programs: ProgramRepository) {}

  async execute(
    programId: string,
    title: string,
    description: ProgramDescription,
  ): Promise<Program> {
    const program = await this.programs.getById(programId);
    const updated = program.updateDetails(title, description);
    await this.programs.save(updated);
    return updated;
  }
}
