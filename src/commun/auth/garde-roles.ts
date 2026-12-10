import {
  CanActivate,
  ExecutionContext,
  ForbiddenException,
  Injectable,
  Logger,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { Reflector } from '@nestjs/core';
import { CodeErreur } from '../erreurs/erreurs';
import { Role } from './role.enum';
import { CLE_ROLES } from './roles.decorateur';
import {
  RequeteAuthentifiee,
  requeteDu,
  UtilisateurAuthentifie,
} from './utilisateur-authentifie';

/** Administrateur simulé tant que l'authentification n'existe pas (développement uniquement). */
export const ADMIN_DEVELOPPEMENT: UtilisateurAuthentifie = {
  id: '00000000-0000-0000-0000-000000000000',
  role: Role.ADMIN,
};

@Injectable()
export class GardeRoles implements CanActivate {
  private readonly journal = new Logger(GardeRoles.name);

  constructor(
    private readonly reflecteur: Reflector,
    private readonly configuration: ConfigService,
  ) {}

  canActivate(contexte: ExecutionContext): boolean {
    const rolesRequis = this.reflecteur.getAllAndOverride<Role[] | undefined>(
      CLE_ROLES,
      [contexte.getHandler(), contexte.getClass()],
    );
    if (!rolesRequis?.length) return true;

    const requete = requeteDu(contexte);
    const utilisateur =
      requete.utilisateur ?? this.simulerAdminSiAutorise(requete);

    if (!utilisateur) {
      throw new UnauthorizedException({
        code: CodeErreur.NonAuthentifie,
        message: 'Authentification requise',
      });
    }
    if (!rolesRequis.includes(utilisateur.role)) {
      this.journal.warn(
        `[canActivate] acces refuse a l'utilisateur ${utilisateur.id}`,
      );
      throw new ForbiddenException({
        code: CodeErreur.Interdit,
        message: "Vous n'avez pas le droit d'effectuer cette action",
      });
    }
    return true;
  }

  private simulerAdminSiAutorise(
    requete: RequeteAuthentifiee,
  ): UtilisateurAuthentifie | undefined {
    const simulationActive =
      this.configuration.get<string>('AUTH_DISABLED') === 'true' &&
      this.configuration.get<string>('NODE_ENV') !== 'production';
    if (!simulationActive) return undefined;

    requete.utilisateur = ADMIN_DEVELOPPEMENT;
    return ADMIN_DEVELOPPEMENT;
  }
}
