import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { error } from '../erreurs/catalogue-erreurs';
import { definePermissions } from './permissions';
import { PERMISSION_KEY, PermissionRequise } from './peut.decorateur';
import { requeteDu } from './utilisateur-authentifie';

/** S'exécute après GardeAuthentification. Sans `@Peut`, ne demande rien de plus que la connexion. */
@Injectable()
export class PermissionsGuard implements CanActivate {
  private readonly logger = new Logger(PermissionsGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const requise = this.reflector.getAllAndOverride<
      PermissionRequise | undefined
    >(PERMISSION_KEY, [context.getHandler(), context.getClass()]);
    if (!requise) return true;

    const user = requeteDu(context).user;
    if (!user) throw error('NOT_AUTHENTICATED');
    if (!definePermissions(user).can(requise.action, requise.subject)) {
      this.logger.warn(
        `[canActivate] ${requise.action} ${requise.subject} refuse a l'utilisateur ${user.id}`,
      );
      throw error('FORBIDDEN');
    }
    return true;
  }
}
