import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { error } from '../../commun/erreurs/catalogue-erreurs';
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
      throw error('COURSE_NOT_FOUND');
    }

    const exists = await (this.courseRepository as any).existsBy({
      id: Number(courseId),
    });
    if (!exists) {
      throw error('COURSE_NOT_FOUND');
    }
  }
}
