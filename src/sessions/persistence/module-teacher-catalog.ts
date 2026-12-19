import { Injectable } from '@nestjs/common';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { TeachersRepository } from '../../professeurs/professeurs.repository';
import { TeacherCatalog } from '../assigned-teacher';

@Injectable()
export class ModuleTeacherCatalog implements TeacherCatalog {
  constructor(private readonly teachers: TeachersRepository) {}

  async ensureActiveTeacherExists(teacherId: string): Promise<void> {
    const teacher = await this.teachers.findActiveById(teacherId);
    if (!teacher) throw error('PROFESSEUR_INTROUVABLE');
  }
}
