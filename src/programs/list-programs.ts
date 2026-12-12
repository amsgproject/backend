import { Program, ProgramRepository } from './program';

export class ListPrograms {
  constructor(private readonly programs: ProgramRepository) {}

  execute(): Promise<ReadonlyArray<Program>> {
    return this.programs.findAll();
  }
}
