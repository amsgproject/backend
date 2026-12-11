import { Injectable } from '@nestjs/common';
import { GetSchoolClass } from '../../classes/get-school-class';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { GetProgram } from '../../programs/get-program';
import { ClassTeachingCatalog } from '../session';

const MINUTES_PER_HOUR = 60;

/**
 * Résout l'existence d'une classe active et le volume horaire en minutes
 * d'un enseignement de son programme en passant exclusivement par les slices
 * exportées par ClassesModule et ProgramsModule.
 */
@Injectable()
export class ModuleClassTeachingCatalog implements ClassTeachingCatalog {
  constructor(
    private readonly getSchoolClass: GetSchoolClass,
    private readonly getProgram: GetProgram,
  ) {}

  async ensureActiveClassExists(classId: string): Promise<void> {
    await this.getSchoolClass.execute(classId);
  }

  async getPlannedMinutes(classId: string, courseId: string): Promise<number> {
    const schoolClass = await this.getSchoolClass.execute(classId);
    const programId = schoolClass.toView().assignedProgram.fold<string>(
      () => {
        throw error('CLASSE_SANS_PROGRAMME');
      },
      (assignedProgramId) => assignedProgramId,
    );
    const program = await this.getProgram.execute(programId);
    const matching = program
      .toView()
      .teachings.filter((teaching) => teaching.courseId === courseId);
    if (matching.length === 0) {
      throw error('MATIERE_ABSENTE_DU_PROGRAMME');
    }
    return matching[0].annualHours * MINUTES_PER_HOUR;
  }
}
