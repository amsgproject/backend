import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Borne, StatutBorne } from './entities/borne.entity';

@Injectable()
export class BornesRepository {
  constructor(
    @InjectRepository(Borne) private readonly depot: Repository<Borne>,
  ) {}

  creer(donnees: Partial<Borne>): Promise<Borne> {
    return this.depot.save(this.depot.create(donnees));
  }

  async lister(
    page: number,
    taillePage: number,
  ): Promise<{ elements: Borne[]; total: number }> {
    const [elements, total] = await this.depot.findAndCount({
      order: { creeLe: 'DESC' },
      skip: (page - 1) * taillePage,
      take: taillePage,
    });
    return { elements, total };
  }

  trouverParId(id: string, manager?: EntityManager): Promise<Borne | null> {
    return this.depotDe(manager).findOneBy({ id });
  }

  /** Verrou en écriture : un code d'appairage ne peut servir qu'une fois, même en cas de requêtes simultanées. */
  trouverEnAttenteParCodeVerrouille(
    codeAppairageHache: string,
    manager: EntityManager,
  ): Promise<Borne | null> {
    return manager.getRepository(Borne).findOne({
      where: { codeAppairageHache, statut: StatutBorne.EN_ATTENTE },
      lock: { mode: 'pessimistic_write' },
    });
  }

  /** Seul le haché du jeton est stocké : la recherche se fait sur l'empreinte. */
  trouverParJetonHache(jetonAppareilHache: string): Promise<Borne | null> {
    return this.depot.findOneBy({ jetonAppareilHache });
  }

  async enregistrerActivite(id: string, le: Date): Promise<void> {
    await this.depot.update(
      { id, statut: StatutBorne.ACTIVE },
      { derniereActiviteLe: le },
    );
  }

  async trouverCodeChiffre(id: string): Promise<string | null> {
    const borne = await this.depot.findOne({
      where: { id },
      select: { id: true, codeAppairageChiffre: true },
    });
    return borne?.codeAppairageChiffre ?? null;
  }

  sauvegarder(borne: Borne, manager?: EntityManager): Promise<Borne> {
    return this.depotDe(manager).save(borne);
  }

  async supprimerLogiquement(
    borne: Borne,
    manager?: EntityManager,
  ): Promise<void> {
    await this.depotDe(manager).softRemove(borne);
  }

  private depotDe(manager?: EntityManager): Repository<Borne> {
    return manager ? manager.getRepository(Borne) : this.depot;
  }
}
