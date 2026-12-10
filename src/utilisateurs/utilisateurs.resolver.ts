import { UseGuards } from '@nestjs/common';
import * as DataLoader from 'dataloader';
import {
  Args,
  Context,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { ContexteGraphql } from '../authentification/cookies';
import { GardeRoles } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { UtilisateurAuthentifie } from '../commun/auth/utilisateur-authentifie';
import { UtilisateurCourant } from '../commun/auth/utilisateur-courant.decorateur';
import { Professeur } from '../professeurs/entities/professeur.entity';
import { ProfesseursRepository } from '../professeurs/professeurs.repository';
import { CreerUtilisateurInput } from './dto/creer-utilisateur.input';
import { FiltreUtilisateursInput } from './dto/filtre-utilisateurs.input';
import { ModifierUtilisateurInput } from './dto/modifier-utilisateur.input';
import {
  PageUtilisateurs,
  ResultatEnvoiIdentifiants,
} from './dto/resultats-utilisateurs.type';
import { Utilisateur } from './entities/utilisateur.entity';
import { UtilisateursService } from './utilisateurs.service';

@Resolver(() => Utilisateur)
@UseGuards(GardeRoles)
@Roles(Role.ADMIN)
export class UtilisateursResolver {
  constructor(
    private readonly utilisateurs: UtilisateursService,
    private readonly professeurs: ProfesseursRepository,
  ) {}

  @Roles(Role.ADMIN, Role.GESTIONNAIRE, Role.PROFESSEUR)
  @ResolveField(() => Professeur, {
    nullable: true,
    description: 'Fiche professeur, uniquement pour le rôle PROFESSEUR',
  })
  async professeur(
    @Parent() utilisateur: Utilisateur,
    @Context() contexte: ContexteGraphql,
  ): Promise<Professeur | null> {
    if (utilisateur.role !== Role.PROFESSEUR) return null;
    return this.chargeurProfesseurs(contexte).load(utilisateur.id);
  }

  /** Regroupe les chargements d'une même requête : 20 lignes = 1 requête SQL, pas 20. */
  private chargeurProfesseurs(
    contexte: ContexteGraphql,
  ): DataLoader<string, Professeur | null> {
    contexte.chargeurs ??= {};
    contexte.chargeurs['professeurs'] ??= new DataLoader<
      string,
      Professeur | null
    >(async (ids) => {
      const fiches = await this.professeurs.trouverParUtilisateurIds(ids);
      const parCompte = new Map(fiches.map((f) => [f.utilisateurId, f]));
      return ids.map((id) => parCompte.get(id) ?? null);
    });
    return contexte.chargeurs['professeurs'] as DataLoader<
      string,
      Professeur | null
    >;
  }

  @Roles(Role.ADMIN, Role.GESTIONNAIRE)
  @Mutation(() => ResultatEnvoiIdentifiants, {
    description:
      'Créer un compte (un gestionnaire ne crée que des professeurs) ; le mot de passe temporaire est envoyé par courriel',
  })
  creerUtilisateur(
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
    @Args('entree') entree: CreerUtilisateurInput,
  ): Promise<ResultatEnvoiIdentifiants> {
    return this.utilisateurs.creerPour(acteur.role, entree);
  }

  @Roles(Role.PROFESSEUR)
  @Query(() => Professeur, {
    name: 'maFicheProfesseur',
    nullable: true,
    description: 'Fiche du professeur connecté',
  })
  maFicheProfesseur(
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
  ): Promise<Professeur | null> {
    return this.professeurs.trouverParUtilisateurId(acteur.id);
  }

  @Roles(Role.ADMIN, Role.GESTIONNAIRE)
  @Query(() => PageUtilisateurs, {
    name: 'utilisateurs',
    description:
      'Liste des comptes ; un gestionnaire ne voit que les professeurs',
  })
  lister(
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
    @Args('filtre', { nullable: true })
    filtre: FiltreUtilisateursInput = new FiltreUtilisateursInput(),
  ): Promise<PageUtilisateurs> {
    return this.utilisateurs.listerPour(acteur.role, filtre);
  }

  @Roles(Role.ADMIN, Role.GESTIONNAIRE)
  @Query(() => Utilisateur, { name: 'utilisateur' })
  trouver(
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<Utilisateur> {
    return this.utilisateurs.trouverPour(acteur.role, id);
  }

  @Roles(Role.ADMIN, Role.GESTIONNAIRE)
  @Mutation(() => Utilisateur, {
    description:
      'Un gestionnaire ne modifie que des professeurs, sans changer de rôle',
  })
  modifierUtilisateur(
    @Args('id', { type: () => ID }) id: string,
    @Args('entree') entree: ModifierUtilisateurInput,
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
  ): Promise<Utilisateur> {
    return this.utilisateurs.modifierPour(acteur.role, id, entree, acteur.id);
  }

  @Mutation(() => Utilisateur, {
    description: 'Désactiver ou réactiver un compte',
  })
  changerActivationUtilisateur(
    @Args('id', { type: () => ID }) id: string,
    @Args('actif') actif: boolean,
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
  ): Promise<Utilisateur> {
    return this.utilisateurs.changerActivation(id, actif, acteur.id);
  }

  @Mutation(() => Utilisateur, {
    description: 'Suppression logique : la ligne reste en base',
  })
  supprimerUtilisateur(
    @Args('id', { type: () => ID }) id: string,
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
  ): Promise<Utilisateur> {
    return this.utilisateurs.supprimer(id, acteur.id);
  }

  @Mutation(() => ResultatEnvoiIdentifiants, {
    description: 'Génère un nouveau mot de passe temporaire',
  })
  reinitialiserMotDePasseUtilisateur(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<ResultatEnvoiIdentifiants> {
    return this.utilisateurs.reinitialiserMotDePasse(id);
  }
}
