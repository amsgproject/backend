import { Injectable } from '@nestjs/common';
import { GetProgram } from '../../programs/get-program';
import { ProgramCatalog } from '../assigned-program';

/**
 * Vérifie l'existence d'un programme en passant par la slice exportée
 * par ProgramsModule (aucun accès direct à la table `programs`).
 */
@Injectable()
export class GetProgramCatalog implements ProgramCatalog {
  constructor(private readonly getProgram: GetProgram) {}

  async ensureExists(programId: string): Promise<void> {
    await this.getProgram.execute(programId);
  }
}
