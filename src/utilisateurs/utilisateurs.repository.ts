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

  trouverParIdAvecMotDePasse(id: string): Promise<Utilisateur | null> {
    return this.depot
      .createQueryBuilder('u')
      .addSelect('u.motDePasseHache')
      .where('u.id = :id', { id })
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

  /** Changer le mot de passe coupe toutes les sessions existantes du compte. */
  async mettreAJourMotDePasse(
    id: string,
    motDePasseHache: string,
    doitChangerMotDePasse: boolean,
  ): Promise<void> {
    await this.depot.update(id, {
      motDePasseHache,
      doitChangerMotDePasse,
      echecsConnexion: 0,
      verrouilleJusqua: null,
      sessionsValidesDepuis: () => 'now()',
    });
  }

  /** Remplace un haché obsolète sans toucher aux sessions. */
  async remplacerMotDePasseHache(
    id: string,
    motDePasseHache: string,
  ): Promise<void> {
    await this.depot.update(id, { motDePasseHache });
  }

  async invaliderSessions(id: string, manager?: EntityManager): Promise<void> {
    await this.depotDe(manager).update(id, {
      sessionsValidesDepuis: () => 'now()',
    });
  }

  /** Incrémentation atomique du compteur d'échecs ; renvoie la nouvelle valeur. */
  async incrementerEchecsConnexion(id: string): Promise<number> {
    await this.depot.increment({ id }, 'echecsConnexion', 1);
    const utilisateur = await this.depot.findOne({
      where: { id },
      select: { id: true, echecsConnexion: true },
    });
    return utilisateur?.echecsConnexion ?? 0;
  }

  async verrouiller(id: string, jusqua: Date): Promise<void> {
    await this.depot.update(id, {
      echecsConnexion: 0,
      verrouilleJusqua: jusqua,
    });
  }

  async reinitialiserEchecsConnexion(id: string): Promise<void> {
    await this.depot.update(id, { echecsConnexion: 0, verrouilleJusqua: null });
  }

  compterAdminsActifs(): Promise<number> {
    return this.depot.countBy({ role: Role.ADMIN, actif: true });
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
