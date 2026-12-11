import { Program, ProgramRepository } from './program';

export class GetProgram {
  constructor(private readonly programs: ProgramRepository) {}

  execute(id: string): Promise<Program> {
    return this.programs.getById(id);
  }
}
