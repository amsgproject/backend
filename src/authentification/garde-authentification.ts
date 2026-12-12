import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  PUBLIC_KEY,
  WITHOUT_PASSWORD_CHANGE_KEY,
} from '../commun/auth/decorateurs-acces';
import { requeteDu } from '../commun/auth/utilisateur-authentifie';
import { error } from '../commun/erreurs/catalogue-erreurs';
import { UsersService } from '../utilisateurs/utilisateurs.service';
import { TokensService } from './jetons.service';

const BEARER_PREFIX = 'Bearer ';

/**
 * Garde global : tout est fermé par défaut, sauf `@Public()`.
 * Le compte est relu à chaque requête : désactivation, suppression et changement de rôle
 * s'appliquent immédiatement, sans attendre l'expiration du jeton.
 */
@Injectable()
export class AuthenticationGuard implements CanActivate {
  private readonly logger = new Logger(AuthenticationGuard.name);

  constructor(
    private readonly reflector: Reflector,
    private readonly tokens: TokensService,
    private readonly users: UsersService,
  ) {}

  async canActivate(context: ExecutionContext): Promise<boolean> {
    // Seules les opérations GraphQL portent des données : les routes HTTP restantes sont des sondes.
    if (context.getType<string>() !== 'graphql') return true;

    const targets = [context.getHandler(), context.getClass()];
    if (this.reflector.getAllAndOverride<boolean>(PUBLIC_KEY, targets))
      return true;

    const requete = requeteDu(context);
    const token = this.extractToken(requete.headers?.authorization);
    const verified = token ? await this.tokens.verifyAccess(token) : null;
    if (!verified) throw error('NOT_AUTHENTICATED');

    const user = await this.users.findActive(verified.userId);
    const cutoffAt = user?.sessionsValidSince;
    if (
      !user ||
      (cutoffAt && verified.issuedAt < Math.floor(cutoffAt.getTime() / 1000))
    ) {
      throw error('NOT_AUTHENTICATED');
    }

    const allowedWithoutChange = this.reflector.getAllAndOverride<boolean>(
      WITHOUT_PASSWORD_CHANGE_KEY,
      targets,
    );
    if (user.mustChangePassword && !allowedWithoutChange) {
      this.logger.warn(
        `[canActivate] utilisateur ${user.id} doit changer son mot de passe`,
      );
      throw error('PASSWORD_CHANGE_REQUIRED');
    }

    requete.user = { id: user.id, role: user.role };
    return true;
  }

  private extractToken(header: string | undefined): string | null {
    return header?.startsWith(BEARER_PREFIX)
      ? header.slice(BEARER_PREFIX.length).trim() || null
      : null;
  }
}
