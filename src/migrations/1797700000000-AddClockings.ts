import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * Table "clockings" : pointages basés sur les affectations hebdomadaires.
 * Remplace l'ancienne logique de session_clockings pour les nouveaux pointages.
 * L'ancienne table session_clockings est conservée pour la migration des données historiques.
 */
export class AddClockings1797700000000 implements MigrationInterface {
  name = 'AddClockings1797700000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "clockings" (
        "id"              UUID          NOT NULL DEFAULT gen_random_uuid(),
        "affectation_id"  UUID          NOT NULL,
        "teacher_id"      UUID          NOT NULL,
        "terminal_id"     UUID          NOT NULL,
        "clocking_date"   DATE          NOT NULL,
        "recorded_at"     TIMESTAMPTZ   NOT NULL DEFAULT now(),
        "deleted_at"      TIMESTAMPTZ,
        CONSTRAINT "PK_clockings" PRIMARY KEY ("id"),
        CONSTRAINT "UQ_clockings_affectation_date"
          UNIQUE ("affectation_id", "clocking_date"),
        CONSTRAINT "FK_clockings_affectation"
          FOREIGN KEY ("affectation_id") REFERENCES "affectations" ("id"),
        CONSTRAINT "FK_clockings_teacher"
          FOREIGN KEY ("teacher_id") REFERENCES "teachers" ("id"),
        CONSTRAINT "FK_clockings_terminal"
          FOREIGN KEY ("terminal_id") REFERENCES "terminals" ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_clockings_teacher_date"
      ON "clockings" ("teacher_id", "clocking_date")
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "clockings"`);
  }
}
