import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { error } from '../erreurs/catalogue-erreurs';
import { Role } from './role.enum';
import { ROLES_KEY } from './roles.decorateur';
import { requeteDu } from './utilisateur-authentifie';

/** S'exécute après GardeAuthentification, qui a placé l'utilisateur sur la requête. */
@Injectable()
export class RolesGuard implements CanActivate {
  private readonly logger = new Logger(RolesGuard.name);

  constructor(private readonly reflector: Reflector) {}

  canActivate(context: ExecutionContext): boolean {
    const rolesRequis = this.reflector.getAllAndOverride<Role[] | undefined>(
      ROLES_KEY,
      [context.getHandler(), context.getClass()],
    );
    if (!rolesRequis?.length) return true;

    const user = requeteDu(context).user;
    if (!user) throw error('NOT_AUTHENTICATED');
    if (!rolesRequis.includes(user.role)) {
      this.logger.warn(`[canActivate] acces refuse a l'utilisateur ${user.id}`);
      throw error('FORBIDDEN');
    }
    return true;
  }
}
