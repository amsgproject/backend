import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { IsNull, MoreThanOrEqual, Repository } from 'typeorm';
import { JetonReinitialisation } from './entities/jeton-reinitialisation.entity';

@Injectable()
export class ReinitialisationsRepository {
  constructor(
    @InjectRepository(JetonReinitialisation)
    private readonly depot: Repository<JetonReinitialisation>,
  ) {}

  creer(donnees: {
    utilisateurId: string;
    empreinteJeton: string;
    expireLe: Date;
  }): Promise<JetonReinitialisation> {
    return this.depot.save(this.depot.create(donnees));
  }

  trouverParEmpreinte(
    empreinteJeton: string,
  ): Promise<JetonReinitialisation | null> {
    return this.depot.findOneBy({ empreinteJeton });
  }

  /** Un seul lien actif par compte : les précédents sont marqués utilisés. */
  async invaliderActifsDe(utilisateurId: string, quand: Date): Promise<void> {
    await this.depot.update(
      { utilisateurId, utiliseLe: IsNull() },
      { utiliseLe: quand },
    );
  }

  /** Atomique : un lien ne sert qu'une fois, même avec deux requêtes simultanées. */
  async consommer(id: string, quand: Date): Promise<boolean> {
    const resultat = await this.depot.update(
      { id, utiliseLe: IsNull() },
      { utiliseLe: quand },
    );
    return resultat.affected === 1;
  }

  /** Sert à limiter les demandes par compte. */
  compterDepuis(utilisateurId: string, depuis: Date): Promise<number> {
    return this.depot.countBy({
      utilisateurId,
      creeLe: MoreThanOrEqual(depuis),
    });
  }

  async invalider(id: string, quand: Date): Promise<void> {
    await this.depot.update({ id, utiliseLe: IsNull() }, { utiliseLe: quand });
  }
}
