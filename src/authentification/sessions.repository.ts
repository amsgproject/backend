import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, Repository } from 'typeorm';
import { Session } from './entities/session.entity';

export interface DonneesSession {
  utilisateurId: string;
  famille: string;
  empreinteJeton: string;
  expireLe: Date;
  agentUtilisateur: string | null;
  ip: string | null;
}

@Injectable()
export class SessionsRepository {
  constructor(
    @InjectRepository(Session) private readonly depot: Repository<Session>,
  ) {}

  creer(donnees: DonneesSession): Promise<Session> {
    return this.depot.save(this.depot.create(donnees));
  }

  trouverParEmpreinte(empreinteJeton: string): Promise<Session | null> {
    return this.depot.findOneBy({ empreinteJeton });
  }

  /** Atomique : un seul appel concurrent obtient `true`, les autres voient une réutilisation. */
  async marquerUtilisee(id: string, quand: Date): Promise<boolean> {
    const resultat = await this.depot.update(
      { id, utiliseLe: IsNull(), revoqueLe: IsNull() },
      { utiliseLe: quand },
    );
    return resultat.affected === 1;
  }

  async revoquerFamille(famille: string, quand: Date): Promise<void> {
    await this.depot.update(
      { famille, revoqueLe: IsNull() },
      { revoqueLe: quand },
    );
  }
}
