import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { Role } from '../commun/auth/role.enum';
import { UserFilterInput } from './dto/filtre-utilisateurs.input';
import { User } from './entities/utilisateur.entity';

export interface NewUserData {
  email: string;
  firstName: string;
  lastName: string;
  role: Role;
  passwordHash: string;
}

@Injectable()
export class UsersRepository {
  constructor(
    @InjectRepository(User)
    private readonly repository: Repository<User>,
  ) {}

  create(data: NewUserData, manager: EntityManager): Promise<User> {
    const repository = manager.getRepository(User);
    return repository.save(
      repository.create({ ...data, active: true, mustChangePassword: true }),
    );
  }

  findById(id: string, manager?: EntityManager): Promise<User | null> {
    return (this.repositoryOf(manager) as any).findOneBy({ id });
  }

  findByEmail(email: string, manager?: EntityManager): Promise<User | null> {
    return (this.repositoryOf(manager) as any).findOneBy({ email });
  }

  findByEmailWithPassword(email: string): Promise<User | null> {
    return this.repository
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.email = :email', { email })
      .getOne();
  }

  findByIdWithPassword(id: string): Promise<User | null> {
    return this.repository
      .createQueryBuilder('u')
      .addSelect('u.passwordHash')
      .where('u.id = :id', { id })
      .getOne();
  }

  async list(
    filter: UserFilterInput,
  ): Promise<{ elements: User[]; total: number }> {
    const query = (this.repository as any).createQueryBuilder('u');

    if (filter.role) query.andWhere('u.role = :role', { role: filter.role });
    if (filter.active !== undefined)
      query.andWhere('u.active = :active', { active: filter.active });
    if (filter.search?.trim()) {
      const pattern = `%${filter.search.trim().toLowerCase()}%`;
      query.andWhere(
        new Brackets((conditions) =>
          conditions
            .where('LOWER(u.email) LIKE :pattern', { pattern })
            .orWhere('LOWER(u.firstName) LIKE :pattern', { pattern })
            .orWhere('LOWER(u.lastName) LIKE :pattern', { pattern }),
        ),
      );
    }

    const [elements, total] = await query
      .orderBy('u.createdAt', 'DESC')
      .skip((filter.page - 1) * filter.pageSize)
      .take(filter.pageSize)
      .getManyAndCount();
    return { elements, total };
  }

  sauvegarder(user: User, manager?: EntityManager): Promise<User> {
    return this.repositoryOf(manager).save(user);
  }

  async softDelete(user: User, manager: EntityManager): Promise<void> {
    await manager.getRepository(User).softRemove(user);
  }

  /** Changer le mot de passe coupe toutes les sessions existantes du compte. */
  async updatePassword(
    id: string,
    passwordHash: string,
    mustChangePassword: boolean,
  ): Promise<void> {
    await (this.repository as any).update(id, {
      passwordHash,
      mustChangePassword,
      failedLoginAttempts: 0,
      lockedUntil: null,
      sessionsValidSince: () => 'now()',
    });
  }

  /** Remplace un haché obsolète sans toucher aux sessions. */
  async replacePasswordHash(id: string, passwordHash: string): Promise<void> {
    await (this.repository as any).update(id, { passwordHash });
  }

  async invalidateSessions(id: string, manager?: EntityManager): Promise<void> {
    await this.repositoryOf(manager).update(id, {
      sessionsValidSince: () => 'now()',
    });
  }

  /** Incrémentation atomique du compteur d'échecs ; renvoie la nouvelle valeur. */
  async incrementLoginFailures(id: string): Promise<number> {
    await (this.repository as any).increment({ id }, 'failedLoginAttempts', 1);
    const user = await (this.repository as any).findOne({
      where: { id },
      select: { id: true, failedLoginAttempts: true },
    });
    return user?.failedLoginAttempts ?? 0;
  }

  async lock(id: string, until: Date): Promise<void> {
    await (this.repository as any).update(id, {
      failedLoginAttempts: 0,
      lockedUntil: until,
    });
  }

  async resetLoginFailures(id: string): Promise<void> {
    await (this.repository as any).update(id, {
      failedLoginAttempts: 0,
      lockedUntil: null,
    });
  }

  countActiveAdmins(): Promise<number> {
    return (this.repository as any).countBy({ role: Role.ADMIN, active: true });
  }

  /** Verrouille les administrateurs actifs pour que deux retraits simultanés ne vident pas le rôle. */
  lockActiveAdmins(manager: EntityManager): Promise<User[]> {
    return (manager.getRepository(User) as any).find({
      where: { role: Role.ADMIN, active: true },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private repositoryOf(manager?: EntityManager): Repository<User> {
    return (manager ? manager.getRepository(User) : this.repository) as any;
  }
}
