import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { isUUID } from 'class-validator';
import { Role } from '../commun/auth/role.enum';
import { Teacher } from './entities/professeur.entity';

export interface TeacherProfileData {
  userId: string;
  phone?: string | null;
}

@Injectable()
export class TeachersRepository {
  constructor(
    @InjectRepository(Teacher)
    private readonly repository: Repository<Teacher>,
  ) {}

  create(data: TeacherProfileData, manager: EntityManager): Promise<Teacher> {
    const repository = manager.getRepository(Teacher);
    return repository.save(
      repository.create({
        userId: data.userId,
        phone: data.phone ?? null,
      }),
    );
  }

  findByUserId(
    userId: string,
    manager?: EntityManager,
  ): Promise<Teacher | null> {
    const repository = manager
      ? manager.getRepository(Teacher)
      : this.repository;
    return (repository as any).findOneBy({ userId });
  }

  /** Une seule requête pour plusieurs comptes (évite une requête par ligne d'une liste). */
  findByUserIds(userIds: readonly string[]): Promise<Teacher[]> {
    return (this.repository as any).findBy({ userId: In([...userIds]) });
  }

  findActiveById(id: string): Promise<Teacher | null> {
    if (!isUUID(id)) return Promise.resolve(null);
    return (this.repository as any).findOne({
      where: {
        id,
        user: { active: true, role: Role.TEACHER },
      },
      relations: { user: true },
    });
  }

  findByIds(ids: readonly string[]): Promise<Teacher[]> {
    return (this.repository as any).findBy({ id: In([...ids]) });
  }

  sauvegarder(profile: Teacher, manager: EntityManager): Promise<Teacher> {
    return manager.getRepository(Teacher).save(profile);
  }

  findByPhone(phone: string, manager?: EntityManager): Promise<Teacher | null> {
    const repository = manager
      ? manager.getRepository(Teacher)
      : this.repository;
    return (repository as any).findOneBy({ phone });
  }

  async softDeleteByUserId(
    userId: string,
    manager: EntityManager,
  ): Promise<void> {
    await (manager.getRepository(Teacher) as any).softDelete({ userId });
  }
}
