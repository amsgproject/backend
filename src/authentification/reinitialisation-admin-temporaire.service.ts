import { Injectable, Logger, OnModuleInit } from '@nestjs/common';
import { DataSource } from 'typeorm';

/**
 * TEMPORAIRE : à supprimer (ce fichier et sa ligne dans AuthentificationModule) une fois l'accès récupéré.
 *
 * Avec REINITIALISER_ADMIN=oui, supprime physiquement les comptes ADMIN au démarrage. Comme
 * onModuleInit passe avant onApplicationBootstrap, AmorcageAdminService recrée ensuite
 * l'administrateur avec ADMIN_EMAIL et envoie le mot de passe temporaire.
 * Retirer la variable après le premier démarrage, sinon chaque redémarrage recrée l'administrateur.
 */
@Injectable()
export class ReinitialisationAdminTemporaire implements OnModuleInit {
  private readonly journal = new Logger(ReinitialisationAdminTemporaire.name);

  constructor(private readonly baseDeDonnees: DataSource) {}

  async onModuleInit(): Promise<void> {
    if (process.env.REINITIALISER_ADMIN !== 'oui') return;

    if (!process.env.ADMIN_EMAIL?.trim()) {
      this.journal.error(
        '[onModuleInit] REINITIALISER_ADMIN ignoree : ADMIN_EMAIL est absent, personne ne pourrait se reconnecter',
      );
      return;
    }

    const supprimes = await this.baseDeDonnees.transaction(async (manager) => {
      const admins = `(SELECT id FROM utilisateurs WHERE role = 'ADMIN')`;
      await manager.query(
        `DELETE FROM sessions WHERE utilisateur_id IN ${admins}`,
      );
      await manager.query(
        `DELETE FROM jetons_reinitialisation WHERE utilisateur_id IN ${admins}`,
      );
      const resultat: unknown = await manager.query(
        `DELETE FROM utilisateurs WHERE role = 'ADMIN'`,
      );
      return Array.isArray(resultat) && typeof resultat[1] === 'number'
        ? resultat[1]
        : 0;
    });

    this.journal.warn(
      `[onModuleInit] ${supprimes} compte(s) administrateur supprime(s). RETIRER la variable REINITIALISER_ADMIN apres ce demarrage`,
    );
  }
}
