import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { EntityManager, Repository } from 'typeorm';
import { Professeur } from './entities/professeur.entity';

export interface DonneesFicheProfesseur {
  utilisateurId: string;
  telephone?: string | null;
  tauxHoraire?: string | null;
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
        tauxHoraire: donnees.tauxHoraire ?? null,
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
