import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThanOrEqual, Repository } from 'typeorm';
import { PasswordResetToken } from './entities/jeton-reinitialisation.entity';

@Injectable()
export class PasswordResetsRepository {
  constructor(
    @InjectRepository(PasswordResetToken)
    private readonly repository: Repository<PasswordResetToken>,
  ) {}

  create(data: {
    userId: string;
    tokenHash: string;
    expiresAt: Date;
  }): Promise<PasswordResetToken> {
    return (this.repository as any).save((this.repository as any).create(data));
  }

  findByHash(tokenHash: string): Promise<PasswordResetToken | null> {
    return (this.repository as any).findOneBy({ tokenHash });
  }

  /** Un seul lien actif par compte : les précédents sont marqués utilisés. */
  async invalidateActiveOf(userId: string, when: Date): Promise<void> {
    await (this.repository as any).update(
      { userId, usedAt: IsNull() },
      { usedAt: when },
    );
  }

  /** Atomique : un lien ne sert qu'une fois, même avec deux requêtes simultanées. */
  async consume(id: string, when: Date): Promise<boolean> {
    const result = await (this.repository as any).update(
      { id, usedAt: IsNull() },
      { usedAt: when },
    );
    return result.affected === 1;
  }

  /** Sert à limiter les demandes par compte. */
  countSince(userId: string, since: Date): Promise<number> {
    return (this.repository as any).countBy({
      userId,
      createdAt: MoreThanOrEqual(since),
    });
  }

  async invalidate(id: string, when: Date): Promise<void> {
    await (this.repository as any).update({ id, usedAt: IsNull() }, { usedAt: when });
  }
}
