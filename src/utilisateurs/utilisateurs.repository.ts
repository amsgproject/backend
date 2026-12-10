import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Brackets, EntityManager, Repository } from 'typeorm';
import { Role } from '../commun/auth/role.enum';
import { FiltreUtilisateursInput } from './dto/filtre-utilisateurs.input';
import { Utilisateur } from './entities/utilisateur.entity';

export interface DonneesNouvelUtilisateur {
  email: string;
  prenom: string;
  nom: string;
  role: Role;
  motDePasseHache: string;
}

@Injectable()
export class UtilisateursRepository {
  constructor(
    @InjectRepository(Utilisateur)
    private readonly depot: Repository<Utilisateur>,
  ) {}

  creer(
    donnees: DonneesNouvelUtilisateur,
    manager: EntityManager,
  ): Promise<Utilisateur> {
    const depot = manager.getRepository(Utilisateur);
    return depot.save(
      depot.create({ ...donnees, actif: true, doitChangerMotDePasse: true }),
    );
  }

  trouverParId(
    id: string,
    manager?: EntityManager,
  ): Promise<Utilisateur | null> {
    return this.depotDe(manager).findOneBy({ id });
  }

  trouverParEmail(
    email: string,
    manager?: EntityManager,
  ): Promise<Utilisateur | null> {
    return this.depotDe(manager).findOneBy({ email });
  }

  trouverParEmailAvecMotDePasse(email: string): Promise<Utilisateur | null> {
    return this.depot
      .createQueryBuilder('u')
      .addSelect('u.motDePasseHache')
      .where('u.email = :email', { email })
      .getOne();
  }

  async lister(
    filtre: FiltreUtilisateursInput,
  ): Promise<{ elements: Utilisateur[]; total: number }> {
    const requete = this.depot.createQueryBuilder('u');

    if (filtre.role) requete.andWhere('u.role = :role', { role: filtre.role });
    if (filtre.actif !== undefined)
      requete.andWhere('u.actif = :actif', { actif: filtre.actif });
    if (filtre.recherche?.trim()) {
      const motif = `%${filtre.recherche.trim().toLowerCase()}%`;
      requete.andWhere(
        new Brackets((conditions) =>
          conditions
            .where('LOWER(u.email) LIKE :motif', { motif })
            .orWhere('LOWER(u.prenom) LIKE :motif', { motif })
            .orWhere('LOWER(u.nom) LIKE :motif', { motif }),
        ),
      );
    }

    const [elements, total] = await requete
      .orderBy('u.creeLe', 'DESC')
      .skip((filtre.page - 1) * filtre.taillePage)
      .take(filtre.taillePage)
      .getManyAndCount();
    return { elements, total };
  }

  sauvegarder(
    utilisateur: Utilisateur,
    manager?: EntityManager,
  ): Promise<Utilisateur> {
    return this.depotDe(manager).save(utilisateur);
  }

  async supprimerLogiquement(
    utilisateur: Utilisateur,
    manager: EntityManager,
  ): Promise<void> {
    await manager.getRepository(Utilisateur).softRemove(utilisateur);
  }

  async mettreAJourMotDePasse(
    id: string,
    motDePasseHache: string,
    doitChangerMotDePasse: boolean,
  ): Promise<void> {
    await this.depot.update(id, { motDePasseHache, doitChangerMotDePasse });
  }

  /** Verrouille les administrateurs actifs pour que deux retraits simultanés ne vident pas le rôle. */
  verrouillerAdminsActifs(manager: EntityManager): Promise<Utilisateur[]> {
    return manager.getRepository(Utilisateur).find({
      where: { role: Role.ADMIN, actif: true },
      lock: { mode: 'pessimistic_write' },
    });
  }

  private depotDe(manager?: EntityManager): Repository<Utilisateur> {
    return manager ? manager.getRepository(Utilisateur) : this.depot;
  }
}
