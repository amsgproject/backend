import { MigrationInterface, QueryRunner } from 'typeorm';

type Operation =
  | ['table', string, string]
  | ['column', string, string, string]
  | ['type', string, string]
  | ['value', string, string, string]
  | ['index', string, string]
  | ['constraint', string, string, string];

/**
 * Passage des noms de tables, colonnes, types et index en anglais.
 * Uniquement des renommages : aucune donnée n'est supprimée ni recopiée, et `down` remet les anciens noms.
 */
const OPERATIONS: Operation[] = [
  ['type', 'utilisateurs_role_enum', 'users_role_enum'],
  ['value', 'users_role_enum', 'PROFESSEUR', 'TEACHER'],
  ['value', 'users_role_enum', 'GESTIONNAIRE', 'MANAGER'],
  ['type', 'bornes_statut_enum', 'terminals_status_enum'],
  ['value', 'terminals_status_enum', 'EN_ATTENTE', 'PENDING'],
  ['value', 'terminals_status_enum', 'REVOQUEE', 'REVOKED'],

  ['table', 'utilisateurs', 'users'],
  ['table', 'professeurs', 'teachers'],
  ['table', 'bornes', 'terminals'],
  ['table', 'jetons_reinitialisation', 'password_reset_tokens'],

  ['column', 'users', 'prenom', 'first_name'],
  ['column', 'users', 'nom', 'last_name'],
  ['column', 'users', 'actif', 'active'],
  ['column', 'users', 'mot_de_passe_hache', 'password_hash'],
  ['column', 'users', 'doit_changer_mot_de_passe', 'must_change_password'],
  ['column', 'users', 'echecs_connexion', 'failed_login_attempts'],
  ['column', 'users', 'verrouille_jusqua', 'locked_until'],
  ['column', 'users', 'sessions_valides_depuis', 'sessions_valid_since'],
  ['column', 'users', 'cree_le', 'created_at'],
  ['column', 'users', 'modifie_le', 'updated_at'],
  ['column', 'users', 'supprime_le', 'deleted_at'],

  ['column', 'teachers', 'utilisateur_id', 'user_id'],
  ['column', 'teachers', 'telephone', 'phone'],
  ['column', 'teachers', 'cree_le', 'created_at'],
  ['column', 'teachers', 'modifie_le', 'updated_at'],
  ['column', 'teachers', 'supprime_le', 'deleted_at'],

  ['column', 'terminals', 'nom', 'name'],
  ['column', 'terminals', 'emplacement', 'location'],
  ['column', 'terminals', 'statut', 'status'],
  ['column', 'terminals', 'code_appairage_hache', 'pairing_code_hash'],
  ['column', 'terminals', 'code_appairage_chiffre', 'pairing_code_encrypted'],
  ['column', 'terminals', 'jeton_appareil_hache', 'device_token_hash'],
  ['column', 'terminals', 'jeton_expire_le', 'token_expires_at'],
  ['column', 'terminals', 'derniere_activite_le', 'last_activity_at'],
  ['column', 'terminals', 'cree_le', 'created_at'],
  ['column', 'terminals', 'modifie_le', 'updated_at'],
  ['column', 'terminals', 'supprime_le', 'deleted_at'],

  ['column', 'sessions', 'utilisateur_id', 'user_id'],
  ['column', 'sessions', 'famille', 'family'],
  ['column', 'sessions', 'empreinte_jeton', 'token_hash'],
  ['column', 'sessions', 'expire_le', 'expires_at'],
  ['column', 'sessions', 'utilise_le', 'used_at'],
  ['column', 'sessions', 'revoque_le', 'revoked_at'],
  ['column', 'sessions', 'agent_utilisateur', 'user_agent'],
  ['column', 'sessions', 'cree_le', 'created_at'],

  ['column', 'password_reset_tokens', 'utilisateur_id', 'user_id'],
  ['column', 'password_reset_tokens', 'empreinte_jeton', 'token_hash'],
  ['column', 'password_reset_tokens', 'expire_le', 'expires_at'],
  ['column', 'password_reset_tokens', 'utilise_le', 'used_at'],
  ['column', 'password_reset_tokens', 'cree_le', 'created_at'],

  ['index', 'UQ_utilisateurs_email_non_supprime', 'UQ_users_email_not_deleted'],
  [
    'index',
    'UQ_professeurs_telephone_non_supprime',
    'UQ_teachers_phone_not_deleted',
  ],
  ['index', 'UQ_sessions_empreinte', 'UQ_sessions_token_hash'],
  ['index', 'IDX_sessions_famille', 'IDX_sessions_family'],
  [
    'index',
    'UQ_jetons_reinitialisation_empreinte',
    'UQ_password_reset_tokens_token_hash',
  ],
  [
    'index',
    'IDX_jetons_reinitialisation_utilisateur',
    'IDX_password_reset_tokens_user',
  ],
  [
    'constraint',
    'teachers',
    'FK_87d505f510fc971e22f5799b902',
    'FK_4668d4752e6766682d1be0b346f',
  ],
];

const sql = (operation: Operation, inverse: boolean): string => {
  switch (operation[0]) {
    case 'table': {
      const [, from, to] = operation;
      return inverse
        ? `ALTER TABLE "${to}" RENAME TO "${from}"`
        : `ALTER TABLE "${from}" RENAME TO "${to}"`;
    }
    case 'column': {
      const [, table, from, to] = operation;
      return inverse
        ? `ALTER TABLE "${table}" RENAME COLUMN "${to}" TO "${from}"`
        : `ALTER TABLE "${table}" RENAME COLUMN "${from}" TO "${to}"`;
    }
    case 'type': {
      const [, from, to] = operation;
      return inverse
        ? `ALTER TYPE "public"."${to}" RENAME TO "${from}"`
        : `ALTER TYPE "public"."${from}" RENAME TO "${to}"`;
    }
    case 'value': {
      const [, type, from, to] = operation;
      return inverse
        ? `ALTER TYPE "public"."${type}" RENAME VALUE '${to}' TO '${from}'`
        : `ALTER TYPE "public"."${type}" RENAME VALUE '${from}' TO '${to}'`;
    }
    case 'constraint': {
      const [, table, from, to] = operation;
      return inverse
        ? `ALTER TABLE "${table}" RENAME CONSTRAINT "${to}" TO "${from}"`
        : `ALTER TABLE "${table}" RENAME CONSTRAINT "${from}" TO "${to}"`;
    }
    case 'index': {
      const [, from, to] = operation;
      return inverse
        ? `ALTER INDEX "public"."${to}" RENAME TO "${from}"`
        : `ALTER INDEX "public"."${from}" RENAME TO "${to}"`;
    }
  }
};

export class RenameToEnglish1797010000000 implements MigrationInterface {
  name = 'RenameToEnglish1797010000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    for (const operation of OPERATIONS) {
      await queryRunner.query(sql(operation, false));
    }
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    for (const operation of [...OPERATIONS].reverse()) {
      await queryRunner.query(sql(operation, true));
    }
  }
}
