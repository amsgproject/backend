import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, In, Repository } from 'typeorm';
import { Professeur } from './entities/professeur.entity';

export interface DonneesFicheProfesseur {
  utilisateurId: string;
  telephone?: string | null;
}

@Injectable()
export class ProfesseursRepository {
  constructor(
    @InjectRepository(Professeur)
    private readonly depot: Repository<Professeur>,
  ) {}

  creer(
    donnees: DonneesFicheProfesseur,
    manager: EntityManager,
  ): Promise<Professeur> {
    const depot = manager.getRepository(Professeur);
    return depot.save(
      depot.create({
        utilisateurId: donnees.utilisateurId,
        telephone: donnees.telephone ?? null,
      }),
    );
  }

  trouverParUtilisateurId(
    utilisateurId: string,
    manager?: EntityManager,
  ): Promise<Professeur | null> {
    const depot = manager ? manager.getRepository(Professeur) : this.depot;
    return depot.findOneBy({ utilisateurId });
  }

  /** Une seule requête pour plusieurs comptes (évite une requête par ligne d'une liste). */
  trouverParUtilisateurIds(
    utilisateurIds: readonly string[],
  ): Promise<Professeur[]> {
    return this.depot.findBy({ utilisateurId: In([...utilisateurIds]) });
  }

  sauvegarder(fiche: Professeur, manager: EntityManager): Promise<Professeur> {
    return manager.getRepository(Professeur).save(fiche);
  }

  trouverParTelephone(
    telephone: string,
    manager?: EntityManager,
  ): Promise<Professeur | null> {
    const depot = manager ? manager.getRepository(Professeur) : this.depot;
    return depot.findOneBy({ telephone });
  }

  async supprimerLogiquementParUtilisateurId(
    utilisateurId: string,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Professeur).softDelete({ utilisateurId });
  }
}
