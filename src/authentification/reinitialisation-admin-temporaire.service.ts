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
export class TemporaryAdminReset implements OnModuleInit {
  private readonly logger = new Logger(TemporaryAdminReset.name);

  constructor(private readonly database: DataSource) {}

  async onModuleInit(): Promise<void> {
    if (process.env.REINITIALISER_ADMIN !== 'oui') return;

    if (!process.env.ADMIN_EMAIL?.trim()) {
      this.logger.error(
        '[onModuleInit] REINITIALISER_ADMIN ignoree : ADMIN_EMAIL est absent, personne ne pourrait se reconnecter',
      );
      return;
    }

    const deleted = await this.database.transaction(async (manager) => {
      const admins = `(SELECT id FROM users WHERE role = 'ADMIN')`;
      await manager.query(`DELETE FROM sessions WHERE user_id IN ${admins}`);
      await manager.query(
        `DELETE FROM password_reset_tokens WHERE user_id IN ${admins}`,
      );
      const result: unknown = await manager.query(
        `DELETE FROM users WHERE role = 'ADMIN'`,
      );
      return Array.isArray(result) && typeof result[1] === 'number'
        ? result[1]
        : 0;
    });

    this.logger.warn(
      `[onModuleInit] ${deleted} compte(s) administrateur supprime(s). RETIRER la variable REINITIALISER_ADMIN apres ce demarrage`,
    );
  }
}
