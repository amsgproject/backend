import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import { erreur } from '../erreurs/catalogue-erreurs';
import { definirPermissions } from './permissions';
import { CLE_PERMISSION, PermissionRequise } from './peut.decorateur';
import { requeteDu } from './utilisateur-authentifie';

/** S'exécute après GardeAuthentification. Sans `@Peut`, ne demande rien de plus que la connexion. */
@Injectable()
export class GardePermissions implements CanActivate {
  private readonly journal = new Logger(GardePermissions.name);

  constructor(private readonly reflecteur: Reflector) {}

  canActivate(contexte: ExecutionContext): boolean {
    const requise = this.reflecteur.getAllAndOverride<
      PermissionRequise | undefined
    >(CLE_PERMISSION, [contexte.getHandler(), contexte.getClass()]);
    if (!requise) return true;

    const utilisateur = requeteDu(contexte).utilisateur;
    if (!utilisateur) throw erreur('NON_AUTHENTIFIE');
    if (!definirPermissions(utilisateur).can(requise.action, requise.sujet)) {
      this.journal.warn(
        `[canActivate] ${requise.action} ${requise.sujet} refuse a l'utilisateur ${utilisateur.id}`,
      );
      throw erreur('INTERDIT');
    }
    return true;
  }
}
