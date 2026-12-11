import { Program, ProgramRepository } from './program';

export class DeleteProgram {
  constructor(private readonly programs: ProgramRepository) {}

  async execute(programId: string): Promise<Program> {
    const program = await this.programs.getById(programId);
    await this.programs.delete(programId);
    return program;
  }
}
