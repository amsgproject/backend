import {
  CanActivate,
  ExecutionContext,
  Injectable,
  Logger,
} from '@nestjs/common';
import { Reflector } from '@nestjs/core';
import {
  CLE_PUBLIC,
  CLE_SANS_CHANGEMENT_MOT_DE_PASSE,
} from '../commun/auth/decorateurs-acces';
import { requeteDu } from '../commun/auth/utilisateur-authentifie';
import { erreur } from '../commun/erreurs/catalogue-erreurs';
import { UtilisateursService } from '../utilisateurs/utilisateurs.service';
import { JetonsService } from './jetons.service';

const PREFIXE_BEARER = 'Bearer ';

/**
 * Garde global : tout est fermé par défaut, sauf `@Public()`.
 * Le compte est relu à chaque requête : désactivation, suppression et changement de rôle
 * s'appliquent immédiatement, sans attendre l'expiration du jeton.
 */
@Injectable()
export class GardeAuthentification implements CanActivate {
  private readonly journal = new Logger(GardeAuthentification.name);

  constructor(
    private readonly reflecteur: Reflector,
    private readonly jetons: JetonsService,
    private readonly utilisateurs: UtilisateursService,
  ) {}

  async canActivate(contexte: ExecutionContext): Promise<boolean> {
    // Seules les opérations GraphQL portent des données : les routes HTTP restantes sont des sondes.
    if (contexte.getType<string>() !== 'graphql') return true;

    const cibles = [contexte.getHandler(), contexte.getClass()];
    if (this.reflecteur.getAllAndOverride<boolean>(CLE_PUBLIC, cibles))
      return true;

    const requete = requeteDu(contexte);
    const jeton = this.extraireJeton(requete.headers?.authorization);
    const verifie = jeton ? await this.jetons.verifierAcces(jeton) : null;
    if (!verifie) throw erreur('NON_AUTHENTIFIE');

    const utilisateur = await this.utilisateurs.trouverActif(
      verifie.utilisateurId,
    );
    const coupeLe = utilisateur?.sessionsValidesDepuis;
    if (
      !utilisateur ||
      (coupeLe && verifie.emisLe < Math.floor(coupeLe.getTime() / 1000))
    ) {
      throw erreur('NON_AUTHENTIFIE');
    }

    const autoriseSansChangement = this.reflecteur.getAllAndOverride<boolean>(
      CLE_SANS_CHANGEMENT_MOT_DE_PASSE,
      cibles,
    );
    if (utilisateur.doitChangerMotDePasse && !autoriseSansChangement) {
      this.journal.warn(
        `[canActivate] utilisateur ${utilisateur.id} doit changer son mot de passe`,
      );
      throw erreur('CHANGEMENT_MOT_DE_PASSE_REQUIS');
    }

    requete.utilisateur = { id: utilisateur.id, role: utilisateur.role };
    return true;
  }

  private extraireJeton(entete: string | undefined): string | null {
    return entete?.startsWith(PREFIXE_BEARER)
      ? entete.slice(PREFIXE_BEARER.length).trim() || null
      : null;
  }
}
