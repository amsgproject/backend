import { ProgramCatalog } from './assigned-program';
import { SchoolClassPage, SchoolClassRepository } from './school-class';

export class ListClassesByProgram {
  constructor(
    private readonly classes: SchoolClassRepository,
    private readonly programs: ProgramCatalog,
  ) {}

  async execute(
    programId: string,
    page: number,
    pageSize: number,
  ): Promise<SchoolClassPage> {
    await this.programs.ensureExists(programId);
    return this.classes.findPageByProgramId(programId, page, pageSize);
  }
}
