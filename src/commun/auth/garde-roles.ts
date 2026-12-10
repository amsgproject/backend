import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { erreur } from '../erreurs/catalogue-erreurs';
import { Role } from './role.enum';
import { CLE_ROLES } from './roles.decorateur';
import { requeteDu } from './utilisateur-authentifie';

/** S'exécute après GardeAuthentification, qui a placé l'utilisateur sur la requête. */
@Injectable()
export class GardeRoles implements CanActivate {
  private readonly journal = new Logger(GardeRoles.name);

  constructor(private readonly reflecteur: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const rolesRequis = this.reflecteur.getAllAndOverride<Role[] | undefined>(
      CLE_ROLES,
      [contexte.getHandler(), contexte.getClass()],
    );
    if (!rolesRequis?.length) return true;

    const utilisateur = requeteDu(contexte).utilisateur;
    if (!utilisateur) throw erreur('NON_AUTHENTIFIE');
    if (!rolesRequis.includes(utilisateur.role)) {
      this.journal.warn(
        `[canActivate] acces refuse a l'utilisateur ${utilisateur.id}`,
      );
      throw erreur('INTERDIT');
    }
    return true;
  }
}
