import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { erreur } from '../../commun/erreurs/catalogue-erreurs';
import { Course } from '../../courses/entities/course.entity';
import { CourseCatalog } from '../curriculum';

/**
 * Adaptateur TypeORM vers la table `courses` sans modifier `src/courses/`.
 * Pourra déléguer à `CoursesService` dès que celui-ci lira PostgreSQL.
 */
@Injectable()
export class TypeOrmCourseCatalog implements CourseCatalog {
  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
  ) {}

  async ensureExists(courseId: string): Promise<void> {
    if (!/^[1-9]\d*$/.test(courseId)) {
      throw erreur('MATIERE_INTROUVABLE');
    }

    const exists = await this.courseRepository.existsBy({
      id: Number(courseId),
    });
    if (!exists) {
      throw erreur('MATIERE_INTROUVABLE');
    }
  }
}
