import { MigrationInterface, QueryRunner } from 'typeorm';

/**
 * L'entité Course déclare created_at / updated_at mais aucune migration ne les
 * créait : en production (sans synchronize) toute lecture des cours échouait
 * avec « column Course.created_at does not exist ».
 */
export class AddCoursesTimestamps1797800000000 implements MigrationInterface {
  name = 'AddCoursesTimestamps1797800000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "courses"
        ADD COLUMN IF NOT EXISTS "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        ADD COLUMN IF NOT EXISTS "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now()
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "courses"
        DROP COLUMN IF EXISTS "created_at",
        DROP COLUMN IF EXISTS "updated_at"
    `);
  }
}
