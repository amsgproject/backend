import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { ILike, Not, Repository } from 'typeorm';
import { error } from '../../commun/erreurs/catalogue-erreurs';
import { isUniquenessViolation } from '../../commun/erreurs/erreurs';
import { NoAssignedProgram, ProgramAssignment } from '../assigned-program';
import { NoClassDescription, TextClassDescription } from '../class-description';
import {
  SchoolClass,
  SchoolClassPage,
  SchoolClassRepository,
} from '../school-class';
import { SchoolClassOrmEntity } from './school-class.orm-entity';

@Injectable()
export class TypeOrmSchoolClassRepository implements SchoolClassRepository {
  constructor(
    @InjectRepository(SchoolClassOrmEntity)
    private readonly repository: Repository<SchoolClassOrmEntity>,
  ) {}

  async findPage(page: number, pageSize: number): Promise<SchoolClassPage> {
    const [entities, total] = await (this.repository as any).findAndCount({
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      elements: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async findPageByProgramId(
    programId: string,
    page: number,
    pageSize: number,
  ): Promise<SchoolClassPage> {
    const [entities, total] = await (this.repository as any).findAndCount({
      where: { hasAssignedProgram: true, assignedProgramId: programId },
      order: { createdAt: 'ASC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return {
      elements: entities.map((entity) => this.toDomain(entity)),
      total,
    };
  }

  async getById(id: string): Promise<SchoolClass> {
    const matching = await (this.repository as any).find({ where: { id }, take: 1 });
    if (matching.length === 0) {
      throw error('CLASS_NOT_FOUND');
    }
    return this.toDomain(matching[0]);
  }

  existsByName(name: string): Promise<boolean> {
    return (this.repository as any).existsBy({ name: ILike(name.trim()) });
  }

  existsByNameExcludingId(name: string, excludedId: string): Promise<boolean> {
    return (this.repository as any).existsBy({
      id: Not(excludedId),
      name: ILike(name.trim()),
    });
  }

  async save(schoolClass: SchoolClass): Promise<void> {
    const view = schoolClass.toView();
    const persisted = {
      name: view.name,
      ...view.description.fold(
        () => ({ hasDescription: false, descriptionText: '' }),
        (text) => ({ hasDescription: true, descriptionText: text }),
      ),
      ...view.assignedProgram.fold(
        () => ({ hasAssignedProgram: false, assignedProgramId: '' }),
        (programId) => ({
          hasAssignedProgram: true,
          assignedProgramId: programId,
        }),
      ),
    };

    try {
      const existing = await (this.repository as any).find({
        where: { id: view.id },
        take: 1,
      });
      const entity =
        existing.length > 0
          ? Object.assign(existing[0], persisted)
          : (this.repository as any).create({ id: view.id, ...persisted });
      await (this.repository as any).save(entity);
    } catch (caught: unknown) {
      if (isUniquenessViolation(caught)) {
        throw error('CLASS_NAME_ALREADY_USED');
      }
      throw caught;
    }
  }

  async delete(id: string): Promise<void> {
    const matching = await (this.repository as any).find({ where: { id }, take: 1 });
    if (matching.length === 0) {
      throw error('CLASS_NOT_FOUND');
    }
    await (this.repository as any).softRemove(matching[0]);
  }

  private toDomain(entity: SchoolClassOrmEntity): SchoolClass {
    const description = entity.hasDescription
      ? new TextClassDescription(entity.descriptionText)
      : new NoClassDescription();
    const assignedProgram = entity.hasAssignedProgram
      ? new ProgramAssignment(entity.assignedProgramId)
      : new NoAssignedProgram();
    return new SchoolClass(
      entity.id,
      entity.name,
      description,
      assignedProgram,
    );
  }
}
