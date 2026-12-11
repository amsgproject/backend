import { ProgramPage, ProgramRepository } from './program';

export class ListProgramsPage {
  constructor(private readonly programs: ProgramRepository) {}

  execute(page: number, pageSize: number): Promise<ProgramPage> {
    return this.programs.findPage(page, pageSize);
  }
}
