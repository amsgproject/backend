import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Convertit une base créée par les premières migrations (noms français) vers
 * le schéma anglais attendu par les entités actuelles.
 *
 * Toutes les opérations sont conditionnelles afin que la migration soit sûre
 * sur une base déjà partiellement migrée.
 */
export class RepairLegacyFrenchSchema1797120000000
  implements MigrationInterface
{
  name = 'RepairLegacyFrenchSchema1797120000000';

  private async renameTable(
    queryRunner: QueryRunner,
    from: string,
    to: string,
  ): Promise<void> {
    const hasFrom = await queryRunner.hasTable(from);
    const hasTo = await queryRunner.hasTable(to);
    if (hasFrom && !hasTo) {
      await queryRunner.renameTable(from, to);
    }
  }

  private async renameColumn(
    queryRunner: QueryRunner,
    table: string,
    from: string,
    to: string,
  ): Promise<void> {
    const metadata = await queryRunner.getTable(table);
    if (!metadata || metadata.findColumnByName(to)) return;
    if (metadata.findColumnByName(from)) {
      await queryRunner.renameColumn(table, from, to);
    }
  }

  async up(queryRunner: QueryRunner): Promise<void> {
    await this.renameTable(queryRunner, 'utilisateurs', 'users');
    await this.renameTable(queryRunner, 'professeurs', 'teachers');
    await this.renameTable(queryRunner, 'bornes', 'terminals');
    await this.renameTable(
      queryRunner,
      'jetons_reinitialisation',
      'password_reset_tokens',
    );

    const columns: [string, string, string][] = [
      ['users', 'prenom', 'first_name'],
      ['users', 'nom', 'last_name'],
      ['users', 'actif', 'active'],
      ['users', 'mot_de_passe_hache', 'password_hash'],
      ['users', 'doit_changer_mot_de_passe', 'must_change_password'],
      ['users', 'echecs_connexion', 'failed_login_attempts'],
      ['users', 'verrouille_jusqua', 'locked_until'],
      ['users', 'sessions_valides_depuis', 'sessions_valid_since'],
      ['users', 'cree_le', 'created_at'],
      ['users', 'modifie_le', 'updated_at'],
      ['users', 'supprime_le', 'deleted_at'],
      ['teachers', 'utilisateur_id', 'user_id'],
      ['teachers', 'telephone', 'phone'],
      ['teachers', 'cree_le', 'created_at'],
      ['teachers', 'modifie_le', 'updated_at'],
      ['teachers', 'supprime_le', 'deleted_at'],
      ['terminals', 'nom', 'name'],
      ['terminals', 'emplacement', 'location'],
      ['terminals', 'statut', 'status'],
      ['terminals', 'code_appairage_hache', 'pairing_code_hash'],
      ['terminals', 'code_appairage_chiffre', 'pairing_code_encrypted'],
      ['terminals', 'jeton_appareil_hache', 'device_token_hash'],
      ['terminals', 'jeton_expire_le', 'token_expires_at'],
      ['terminals', 'derniere_activite_le', 'last_activity_at'],
      ['terminals', 'cree_le', 'created_at'],
      ['terminals', 'modifie_le', 'updated_at'],
      ['terminals', 'supprime_le', 'deleted_at'],
      ['sessions', 'utilisateur_id', 'user_id'],
      ['sessions', 'famille', 'family'],
      ['sessions', 'empreinte_jeton', 'token_hash'],
      ['sessions', 'expire_le', 'expires_at'],
      ['sessions', 'utilise_le', 'used_at'],
      ['sessions', 'revoque_le', 'revoked_at'],
      ['sessions', 'agent_utilisateur', 'user_agent'],
      ['sessions', 'cree_le', 'created_at'],
      ['password_reset_tokens', 'utilisateur_id', 'user_id'],
      ['password_reset_tokens', 'empreinte_jeton', 'token_hash'],
      ['password_reset_tokens', 'expire_le', 'expires_at'],
      ['password_reset_tokens', 'utilise_le', 'used_at'],
      ['password_reset_tokens', 'cree_le', 'created_at'],
    ];

    for (const [table, from, to] of columns) {
      await this.renameColumn(queryRunner, table, from, to);
    }
  }

  async down(): Promise<void> {
    // Migration de réparation volontairement irréversible : aucun objet n'est supprimé.
  }
}
