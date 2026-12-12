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
import { GraphqlContext } from '../authentification/cookies';
import { RolesGuard } from '../commun/auth/garde-roles';
import { Role } from '../commun/auth/role.enum';
import { Roles } from '../commun/auth/roles.decorateur';
import { AuthenticatedUser } from '../commun/auth/utilisateur-authentifie';
import { CurrentUser } from '../commun/auth/utilisateur-courant.decorateur';
import { Teacher } from '../professeurs/entities/professeur.entity';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { CreateUserInput } from './dto/creer-utilisateur.input';
import { UserFilterInput } from './dto/filtre-utilisateurs.input';
import { UpdateUserInput } from './dto/modifier-utilisateur.input';
import {
  UsersPage,
  CredentialsDeliveryResult,
} from './dto/resultats-utilisateurs.type';
import { User } from './entities/utilisateur.entity';
import { UsersService } from './utilisateurs.service';

@Resolver(() => User)
@UseGuards(RolesGuard)
@Roles(Role.ADMIN)
export class UsersResolver {
  constructor(
    private readonly users: UsersService,
    private readonly teachers: TeachersRepository,
  ) {}

  @Roles(Role.ADMIN, Role.MANAGER, Role.TEACHER)
  @ResolveField(() => Teacher, {
    nullable: true,
    description: 'Fiche professeur, uniquement pour le rôle TEACHER',
  })
  async teacher(
    @Parent() user: User,
    @Context() context: GraphqlContext,
  ): Promise<Teacher | null> {
    if (user.role !== Role.TEACHER) return null;
    return this.teachersLoader(context).load(user.id);
  }

  /** Regroupe les chargements d'une même requête : 20 lignes = 1 requête SQL, pas 20. */
  private teachersLoader(
    context: GraphqlContext,
  ): DataLoader<string, Teacher | null> {
    context.loaders ??= {};
    context.loaders['teachers'] ??= new DataLoader<string, Teacher | null>(
      async (ids) => {
        const profiles = await this.teachers.findByUserIds(ids);
        const byAccount = new Map(profiles.map((f) => [f.userId, f]));
        return ids.map((id) => byAccount.get(id) ?? null);
      },
    );
    return context.loaders['teachers'] as DataLoader<string, Teacher | null>;
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Mutation(() => CredentialsDeliveryResult, {
    description:
      'Créer un compte (un gestionnaire ne crée que des professeurs) ; le mot de passe temporaire est envoyé par courriel',
  })
  createUser(
    @CurrentUser() actor: AuthenticatedUser,
    @Args('input') input: CreateUserInput,
  ): Promise<CredentialsDeliveryResult> {
    return this.users.createFor(actor.role, input);
  }

  @Roles(Role.TEACHER)
  @Query(() => Teacher, {
    name: 'myTeacherProfile',
    nullable: true,
    description: 'Fiche du professeur connecté',
  })
  myTeacherProfile(
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<Teacher | null> {
    return this.teachers.findByUserId(actor.id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Query(() => UsersPage, {
    name: 'users',
    description:
      'Liste des comptes ; un gestionnaire ne voit que les professeurs',
  })
  list(
    @CurrentUser() actor: AuthenticatedUser,
    @Args('filter', { nullable: true })
    filter: UserFilterInput = new UserFilterInput(),
  ): Promise<UsersPage> {
    return this.users.listFor(actor.role, filter);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Query(() => User, { name: 'user' })
  find(
    @CurrentUser() actor: AuthenticatedUser,
    @Args('id', { type: () => ID }) id: string,
  ): Promise<User> {
    return this.users.findFor(actor.role, id);
  }

  @Roles(Role.ADMIN, Role.MANAGER)
  @Mutation(() => User, {
    description:
      'Un gestionnaire ne modifie que des professeurs, sans changer de rôle',
  })
  updateUser(
    @Args('id', { type: () => ID }) id: string,
    @Args('input') input: UpdateUserInput,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<User> {
    return this.users.updateFor(actor.role, id, input, actor.id);
  }

  @Mutation(() => User, {
    description: 'Désactiver ou réactiver un compte',
  })
  changeUserActivation(
    @Args('id', { type: () => ID }) id: string,
    @Args('active') active: boolean,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<User> {
    return this.users.changeActivation(id, active, actor.id);
  }

  @Mutation(() => User, {
    description: 'Suppression logique : la ligne reste en base',
  })
  deleteUser(
    @Args('id', { type: () => ID }) id: string,
    @CurrentUser() actor: AuthenticatedUser,
  ): Promise<User> {
    return this.users.delete(id, actor.id);
  }

  @Mutation(() => CredentialsDeliveryResult, {
    description: 'Génère un nouveau mot de passe temporaire',
  })
  resetUserPassword(
    @Args('id', { type: () => ID }) id: string,
  ): Promise<CredentialsDeliveryResult> {
    return this.users.resetPassword(id);
  }
}
