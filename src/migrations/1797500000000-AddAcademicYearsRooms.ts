import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAcademicYearsRooms1797500000000 implements MigrationInterface {
  name = 'AddAcademicYearsRooms1797500000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "academic_years" (
        "id"         UUID        NOT NULL DEFAULT gen_random_uuid(),
        "label"      VARCHAR(20) NOT NULL,
        "start_date" DATE        NOT NULL,
        "end_date"   DATE        NOT NULL,
        "is_active"  BOOLEAN     NOT NULL DEFAULT FALSE,
        "created_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_academic_years" PRIMARY KEY ("id")
      )
    `);
    await queryRunner.query(`
      CREATE UNIQUE INDEX IF NOT EXISTS "UQ_academic_years_label_active"
      ON "academic_years" ("label")
      WHERE "deleted_at" IS NULL
    `);

    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "rooms" (
        "id"         UUID          NOT NULL DEFAULT gen_random_uuid(),
        "name"       VARCHAR(100)  NOT NULL,
        "created_at" TIMESTAMPTZ   NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMPTZ   NOT NULL DEFAULT now(),
        "deleted_at" TIMESTAMPTZ,
        CONSTRAINT "PK_rooms" PRIMARY KEY ("id")
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "rooms"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "UQ_academic_years_label_active"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "academic_years"`);
  }
}
