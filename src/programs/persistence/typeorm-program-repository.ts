import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { In, Repository } from 'typeorm';
import { GestionnaireTransaction } from '../../commun/base-de-donnees/gestionnaire-transaction';
import { erreur } from '../../commun/erreurs/catalogue-erreurs';
import { estViolationUnicite } from '../../commun/erreurs/erreurs';
import { Curriculum, Teaching, TeachingView } from '../curriculum';
import {
  Program,
  ProgramPage,
  ProgramRepository,
  TeachingsBatchLoader,
} from '../program';
import { NoDescription, TextDescription } from '../program-description';
import { ProgramOrmEntity, TeachingOrmEntity } from './program.orm-entity';

@Injectable()
export class TypeOrmProgramRepository
  implements ProgramRepository, TeachingsBatchLoader
{
  constructor(
    @InjectRepository(ProgramOrmEntity)
    private readonly programRepository: Repository<ProgramOrmEntity>,
    @InjectRepository(TeachingOrmEntity)
    private readonly teachingRepository: Repository<TeachingOrmEntity>,
    private readonly transactions: GestionnaireTransaction,
  ) {}

  async findAll(): Promise<ReadonlyArray<Program>> {
    const programEntities = await this.programRepository.find({
      order: { createdAt: 'ASC' },
    });
    return this.hydratePrograms(programEntities);
  }

  async findPage(page: number, pageSize: number): Promise<ProgramPage> {
    const [programEntities, total] = await this.programRepository.findAndCount({
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    const elements = await this.hydratePrograms(programEntities);
    return { elements, total };
  }

  async getById(id: string): Promise<Program> {
    const matching = await this.programRepository.find({
      where: { id },
      take: 1,
    });
    if (matching.length === 0) {
      throw erreur('PROGRAMME_INTROUVABLE');
    }
    const teachingEntities = await this.teachingRepository.find({
      where: { programId: id },
      order: { createdAt: 'ASC' },
    });
    return this.toDomain(matching[0], teachingEntities);
  }

  async findTeachingsByProgramIds(
    programIds: ReadonlyArray<string>,
  ): Promise<ReadonlyMap<string, ReadonlyArray<TeachingView>>> {
    if (programIds.length === 0) {
      return new Map();
    }
    const teachingEntities = await this.teachingRepository.find({
      where: { programId: In([...programIds]) },
      order: { createdAt: 'ASC' },
    });
    const entries = programIds.map((programId) => {
      const views = teachingEntities
        .filter((entity) => entity.programId === programId)
        .map((entity) => ({
          courseId: entity.courseId,
          annualHours: entity.annualHours,
        }));
      return [programId, views] as const;
    });
    return new Map(entries);
  }

  async save(program: Program): Promise<void> {
    const view = program.toView();
    const persistedDescription = view.description.fold(
      () => ({ hasDescription: false, descriptionText: '' }),
      (text) => ({ hasDescription: true, descriptionText: text }),
    );

    try {
      await this.transactions.executer(async (manager) => {
        const programsRepo = manager.getRepository(ProgramOrmEntity);
        const teachingsRepo = manager.getRepository(TeachingOrmEntity);

        const existingPrograms = await programsRepo.find({
          where: { id: view.id },
          take: 1,
        });
        const programEntity =
          existingPrograms.length > 0
            ? Object.assign(existingPrograms[0], {
                title: view.title,
                hasDescription: persistedDescription.hasDescription,
                descriptionText: persistedDescription.descriptionText,
              })
            : programsRepo.create({
                id: view.id,
                title: view.title,
                hasDescription: persistedDescription.hasDescription,
                descriptionText: persistedDescription.descriptionText,
              });
        await programsRepo.save(programEntity);

        const existingTeachings = await teachingsRepo.find({
          where: { programId: view.id },
        });
        const desiredByCourseId = new Map(
          view.teachings.map((teaching) => [teaching.courseId, teaching]),
        );

        const teachingsToSoftRemove = existingTeachings.filter(
          (entity) => !desiredByCourseId.has(entity.courseId),
        );
        if (teachingsToSoftRemove.length > 0) {
          await teachingsRepo.softRemove(teachingsToSoftRemove);
        }

        const existingByCourseId = new Map(
          existingTeachings.map((entity) => [entity.courseId, entity]),
        );
        const teachingsToSave = view.teachings.map((teaching) => {
          const existing = existingByCourseId.get(teaching.courseId);
          return existing
            ? Object.assign(existing, { annualHours: teaching.annualHours })
            : teachingsRepo.create({
                programId: view.id,
                courseId: teaching.courseId,
                annualHours: teaching.annualHours,
              });
        });
        if (teachingsToSave.length > 0) {
          await teachingsRepo.save(teachingsToSave);
        }
      });
    } catch (caught: unknown) {
      if (estViolationUnicite(caught)) {
        throw erreur('MATIERE_DEJA_DANS_PROGRAMME');
      }
      throw caught;
    }
  }

  async delete(id: string): Promise<void> {
    await this.transactions.executer(async (manager) => {
      const programsRepo = manager.getRepository(ProgramOrmEntity);
      const teachingsRepo = manager.getRepository(TeachingOrmEntity);

      const matching = await programsRepo.find({ where: { id }, take: 1 });
      if (matching.length === 0) {
        throw erreur('PROGRAMME_INTROUVABLE');
      }

      const activeTeachings = await teachingsRepo.find({
        where: { programId: id },
      });
      if (activeTeachings.length > 0) {
        await teachingsRepo.softRemove(activeTeachings);
      }
      await programsRepo.softRemove(matching[0]);
    });
  }

  private async hydratePrograms(
    programEntities: ReadonlyArray<ProgramOrmEntity>,
  ): Promise<ReadonlyArray<Program>> {
    if (programEntities.length === 0) {
      return [];
    }
    const programIds = programEntities.map((entity) => entity.id);
    const teachingEntities = await this.teachingRepository.find({
      where: { programId: In(programIds) },
      order: { createdAt: 'ASC' },
    });
    return programEntities.map((entity) =>
      this.toDomain(
        entity,
        teachingEntities.filter((teaching) => teaching.programId === entity.id),
      ),
    );
  }

  private toDomain(
    programEntity: ProgramOrmEntity,
    teachingEntities: ReadonlyArray<TeachingOrmEntity>,
  ): Program {
    const description = programEntity.hasDescription
      ? new TextDescription(programEntity.descriptionText)
      : new NoDescription();
    const curriculum = new Curriculum(
      teachingEntities.map(
        (entity) => new Teaching(entity.courseId, entity.annualHours),
      ),
    );
    return new Program(
      programEntity.id,
      programEntity.title,
      description,
      curriculum,
    );
  }
}
