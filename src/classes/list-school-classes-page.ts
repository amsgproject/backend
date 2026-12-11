import { SchoolClassPage, SchoolClassRepository } from './school-class';

export class ListSchoolClassesPage {
  constructor(private readonly classes: SchoolClassRepository) {}

  execute(page: number, pageSize: number): Promise<SchoolClassPage> {
    return this.classes.findPage(page, pageSize);
  }
}
