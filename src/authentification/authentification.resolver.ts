import {
  Args,
  Context,
  Mutation,
  Parent,
  Query,
  ResolveField,
  Resolver,
} from '@nestjs/graphql';
import { Throttle } from '@nestjs/throttler';
import {
  AllowWithoutPasswordChange,
  Public,
} from '../commun/auth/decorateurs-acces';
import { definePermissions } from '../commun/auth/permissions';
import { AuthenticatedUser } from '../commun/auth/utilisateur-authentifie';
import { CurrentUser } from '../commun/auth/utilisateur-courant.decorateur';
import { LIMITS } from '../commun/debit/limites';
import { TeachersRepository } from '../professeurs/professeurs.repository';
import { User } from '../utilisateurs/entities/utilisateur.entity';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import {
  AuthenticationService,
  CallContext,
  IssuedSession,
} from './authentification.service';
import { AuthenticationConfiguration } from './configuration-authentification';
import {
  GraphqlContext,
  clearRefreshCookie,
  readRefreshCookie,
  setRefreshCookie,
  verifyOrigin,
} from './cookies';
import {
  LoginInput,
  UpdateMyProfileInput,
  LoginResult,
} from './dto/authentification.dto';
import { PasswordResetService } from './reinitialisation.service';

@Resolver(() => User)
export class AuthenticationResolver {
  constructor(
    private readonly authentication: AuthenticationService,
    private readonly reset: PasswordResetService,
    private readonly users: UsersService,
    private readonly teachers: TeachersRepository,
    private readonly configuration: AuthenticationConfiguration,
  ) {}

  @Public()
  @Throttle(LIMITS.login)
  @Mutation(() => LoginResult)
  async login(
    @Args('input') input: LoginInput,
    @Context() context: GraphqlContext,
  ): Promise<LoginResult> {
    const session = await this.authentication.login(
      input.email,
      input.password,
      this.callContext(context),
    );
    return this.respond(session, context);
  }

  @Public()
  @Throttle(LIMITS.refresh)
  @Mutation(() => LoginResult, {
    description: 'Renouvelle la session à partir du cookie de rafraîchissement',
  })
  async refreshSession(
    @Context() context: GraphqlContext,
  ): Promise<LoginResult> {
    verifyOrigin(context.req, this.configuration);
    try {
      const session = await this.authentication.refresh(
        readRefreshCookie(context.req),
        this.callContext(context),
      );
      return this.respond(session, context);
    } catch (e) {
      clearRefreshCookie(context.res, this.configuration);
      throw e;
    }
  }

  @Public()
  @Mutation(() => Boolean)
  async logout(@Context() context: GraphqlContext): Promise<boolean> {
    verifyOrigin(context.req, this.configuration);
    await this.authentication.logout(readRefreshCookie(context.req));
    clearRefreshCookie(context.res, this.configuration);
    return true;
  }

  @AllowWithoutPasswordChange()
  @Query(() => User, { description: "L'utilisateur connecté" })
  me(@CurrentUser() current: AuthenticatedUser) {
    return this.users.find(current.id);
  }

  @Throttle(LIMITS.changePassword)
  @Mutation(() => User, {
    description:
      "Modifie son prénom, son nom ou son e-mail (l'e-mail exige le mot de passe actuel)",
  })
  updateMyProfile(
    @CurrentUser() current: AuthenticatedUser,
    @Args('input') input: UpdateMyProfileInput,
  ): Promise<User> {
    return this.authentication.updateMyProfile(current.id, input);
  }

  @AllowWithoutPasswordChange()
  @Throttle(LIMITS.changePassword)
  @Mutation(() => LoginResult, {
    description:
      "Change son mot de passe ; l'ancien n'est requis que hors premier changement. Les autres sessions sont fermées, celle-ci reste ouverte",
  })
  async changeMyPassword(
    @CurrentUser() current: AuthenticatedUser,
    @Args('oldPassword', { type: () => String, nullable: true })
    oldPassword: string | null,
    @Args('newPassword') newPassword: string,
    @Context() context: GraphqlContext,
  ): Promise<LoginResult> {
    const session = await this.authentication.changePassword(
      current.id,
      oldPassword,
      newPassword,
      this.callContext(context),
    );
    return this.respond(session, context);
  }

  @Public()
  @Throttle(LIMITS.forgottenPassword)
  @Mutation(() => Boolean, {
    description: 'Répond toujours true : ne révèle pas si le compte existe',
  })
  async requestPasswordReset(@Args('email') email: string): Promise<boolean> {
    await this.reset.request(email);
    return true;
  }

  @Public()
  @Throttle(LIMITS.reset)
  @Mutation(() => Boolean)
  async resetPassword(
    @Args('token') token: string,
    @Args('newPassword') newPassword: string,
  ): Promise<boolean> {
    await this.reset.reset(token, newPassword);
    return true;
  }

  @ResolveField(() => String, {
    description:
      'Droits (règles CASL, JSON) : sert à masquer les actions interdites, l’API refuse de toute façon',
  })
  async permissions(@Parent() user: User): Promise<string> {
    const profile = await this.teachers.findByUserId(user.id);
    const rights = definePermissions({
      role: user.role,
      teacherId: profile?.id,
    });
    return JSON.stringify(rights.rules);
  }

  private respond(
    session: IssuedSession,
    context: GraphqlContext,
  ): LoginResult {
    setRefreshCookie(context.res, session.refreshToken, this.configuration);
    return {
      accessToken: session.accessToken,
      expiresIn: session.expiresIn,
      user: session.user,
    };
  }

  private callContext(context: GraphqlContext): CallContext {
    return {
      ip: context.req.ip ?? null,
      userAgent: context.req.headers['user-agent'] ?? null,
    };
  }
}
