import { UseGuards } from '@nestjs/common';
import {
  Args,
  ID,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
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

  @Roles(Role.ADMIN, Role.GESTIONNAIRE)
  @ResolveField(() => Professeur, {
    nullable: true,
    description: 'Fiche professeur, uniquement pour le rôle PROFESSEUR',
  })
  professeur(@Parent() utilisateur: Utilisateur): Promise<Professeur | null> {
    return utilisateur.role === Role.PROFESSEUR
      ? this.professeurs.trouverParUtilisateurId(utilisateur.id)
      : Promise.resolve(null);
  }

  @Mutation(() => ResultatEnvoiIdentifiants, {
    description:
      'Créer un compte ; le mot de passe temporaire est renvoyé une seule fois',
  })
  creerUtilisateur(
    @Args('entree') entree: CreerUtilisateurInput,
  ): Promise<ResultatEnvoiIdentifiants> {
    return this.utilisateurs.creer(entree);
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

  @Mutation(() => Utilisateur)
  modifierUtilisateur(
    @Args('id', { type: () => ID }) id: string,
    @Args('entree') entree: ModifierUtilisateurInput,
    @UtilisateurCourant() acteur: UtilisateurAuthentifie,
  ): Promise<Utilisateur> {
    return this.utilisateurs.modifier(id, entree, acteur.id);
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
