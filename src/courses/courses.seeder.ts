import { Injectable, Logger } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { Course } from './entities/course.entity';

export const DEFAULT_COURSES: ReadonlyArray<
  Pick<Course, 'title' | 'description'>
> = [
  {
    title: 'Algorithmique et Structures de Données',
    description:
      "Conception d'algorithmes efficaces, analyse de complexité et maîtrise des structures de données fondamentales.",
  },
  {
    title: 'Développement Web Full-Stack',
    description:
      "Création d'applications web modernes avec architectures frontend, API GraphQL/REST et bonnes pratiques.",
  },
  {
    title: 'Bases de Données Relationnelles',
    description:
      'Modélisation de données, SQL avancé, indexation, transactions et administration PostgreSQL.',
  },
  {
    title: 'Architecture Logicielle et Tests',
    description:
      "Principes SOLID, patrons de conception, architecture modulaire, tests unitaires et tests d'intégration.",
  },
  {
    title: 'DevOps et Conteneurisation',
    description:
      "Déploiement continu, Docker, orchestration de services, supervision et sécurisation d'infrastructures.",
  },
];

export interface CourseSeedResult {
  created: number;
  skipped: number;
  total: number;
}

@Injectable()
export class CoursesSeeder {
  private readonly logger = new Logger(CoursesSeeder.name);

  constructor(
    @InjectRepository(Course)
    private readonly courseRepository: Repository<Course>,
  ) {}

  async seed(): Promise<CourseSeedResult> {
    const titles = DEFAULT_COURSES.map((course) => course.title);
    const existingCourses = await (this.courseRepository as any).find({
      where: { title: In(titles) },
      select: { title: true },
    });

    const existingTitles = new Set(
      existingCourses.map((course) => course.title),
    );
    const coursesToCreate = DEFAULT_COURSES.filter(
      (course) => !existingTitles.has(course.title),
    );

    if (coursesToCreate.length > 0) {
      const entities = this.courseRepository.create(coursesToCreate);
      await this.courseRepository.save(entities);
    }

    const total = await this.courseRepository.count();
    const created = coursesToCreate.length;
    const skipped = DEFAULT_COURSES.length - created;

    this.logger.log(
      `Seed cours terminé : ${created} créé(s), ${skipped} déjà présent(s), ${total} au total en base.`,
    );

    return { created, skipped, total };
  }
}
