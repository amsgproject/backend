import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Terminal, TerminalStatus } from './entities/borne.entity';

@Injectable()
export class TerminalsRepository {
  constructor(
    @InjectRepository(Terminal)
    private readonly repository: Repository<Terminal>,
  ) {}

  create(data: Partial<Terminal>): Promise<Terminal> {
    return (this.repository as any).save((this.repository as any).create(data));
  }

  async list(
    page: number,
    pageSize: number,
  ): Promise<{ elements: Terminal[]; total: number }> {
    const [elements, total] = await (this.repository as any).findAndCount({
      order: { createdAt: 'DESC' },
      skip: (page - 1) * pageSize,
      take: pageSize,
    });
    return { elements, total };
  }

  findById(id: string, manager?: EntityManager): Promise<Terminal | null> {
    return (this.repositoryOf(manager) as any).findOneBy({ id });
  }

  /** Verrou en écriture : un code d'appairage ne peut servir qu'une fois, même en cas de requêtes simultanées. */
  findPendingByCodeLocked(
    pairingCodeHash: string,
    manager: EntityManager,
  ): Promise<Terminal | null> {
    return (manager.getRepository(Terminal) as any).findOne({
      where: { pairingCodeHash, status: TerminalStatus.PENDING },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Seul le haché du jeton est stocké : la recherche se fait sur l'empreinte. */
  findByTokenHash(deviceTokenHash: string): Promise<Terminal | null> {
    return (this.repository as any).findOneBy({ deviceTokenHash });
  }

  /** Prolonge la session : tant que la borne demande des QR, elle ne peut pas expirer. */
  async recordActivity(id: string, at: Date, expiresAt: Date): Promise<void> {
    await (this.repository as any).update(
      { id, status: TerminalStatus.ACTIVE },
      { lastActivityAt: at, tokenExpiresAt: expiresAt },
    );
  }

  async findEncryptedCode(id: string): Promise<string | null> {
    const terminal = await (this.repository as any).findOne({
      where: { id },
      select: { id: true, encryptedPairingCode: true },
    });
    return terminal?.encryptedPairingCode ?? null;
  }

  sauvegarder(terminal: Terminal, manager?: EntityManager): Promise<Terminal> {
    return this.repositoryOf(manager).save(terminal);
  }

  async softDelete(terminal: Terminal, manager?: EntityManager): Promise<void> {
    await this.repositoryOf(manager).softRemove(terminal);
  }

  private repositoryOf(manager?: EntityManager): Repository<Terminal> {
    return (manager ? manager.getRepository(Terminal) : this.repository) as any;
  }
}
