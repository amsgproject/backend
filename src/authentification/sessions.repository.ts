import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Session } from './entities/session.entity';

export interface SessionData {
  userId: string;
  family: string;
  tokenHash: string;
  expiresAt: Date;
  userAgent: string | null;
  ip: string | null;
}

@Injectable()
export class SessionsRepository {
  constructor(
    @InjectRepository(Session) private readonly repository: Repository<Session>,
  ) {}

  create(data: SessionData): Promise<Session> {
    return (this.repository as any).save((this.repository as any).create(data));
  }

  findByHash(tokenHash: string): Promise<Session | null> {
    return (this.repository as any).findOneBy({ tokenHash });
  }

  /** Atomique : un seul appel concurrent obtient `true`, les autres voient une réutilisation. */
  async markUsed(id: string, when: Date): Promise<boolean> {
    const result = await (this.repository as any).update(
      { id, usedAt: IsNull(), revokedAt: IsNull() },
      { usedAt: when },
    );
    return result.affected === 1;
  }

  async revokeFamily(family: string, when: Date): Promise<void> {
    await (this.repository as any).update(
      { family, revokedAt: IsNull() },
      { revokedAt: when },
    );
  }
}
