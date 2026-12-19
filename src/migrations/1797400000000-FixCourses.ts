import { MigrationInterface, QueryRunner } from 'typeorm';

export class FixCourses1797400000000 implements MigrationInterface {
  name = 'FixCourses1797400000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "courses"
        ADD COLUMN IF NOT EXISTS "hourly_rate" integer NOT NULL DEFAULT 0,
        ADD COLUMN IF NOT EXISTS "deleted_at" TIMESTAMPTZ NULL
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_courses_title_not_deleted"
      ON "courses" ("title")
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_courses_title_not_deleted"`);
    await queryRunner.query(`
      ALTER TABLE "courses"
        DROP COLUMN IF EXISTS "hourly_rate",
        DROP COLUMN IF EXISTS "deleted_at"
    `);
  }
}
