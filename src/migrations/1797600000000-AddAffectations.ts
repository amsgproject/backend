import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddAffectations1797600000000 implements MigrationInterface {
  name = 'AddAffectations1797600000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE IF NOT EXISTS "affectations" (
        "id"               UUID          NOT NULL DEFAULT gen_random_uuid(),
        "academic_year_id" UUID          NOT NULL,
        "teacher_id"       UUID          NOT NULL,
        "class_id"         UUID          NOT NULL,
        "course_id"        VARCHAR(20)   NOT NULL,
        "room_id"          UUID          NOT NULL,
        "day_of_week"      SMALLINT      NOT NULL CHECK ("day_of_week" BETWEEN 1 AND 5),
        "start_time"       VARCHAR(5)    NOT NULL,
        "duration_minutes" INTEGER       NOT NULL DEFAULT 180,
        "created_at"       TIMESTAMPTZ   NOT NULL DEFAULT now(),
        "updated_at"       TIMESTAMPTZ   NOT NULL DEFAULT now(),
        "deleted_at"       TIMESTAMPTZ,
        CONSTRAINT "PK_affectations" PRIMARY KEY ("id"),
        CONSTRAINT "FK_affectations_academic_year"
          FOREIGN KEY ("academic_year_id") REFERENCES "academic_years" ("id"),
        CONSTRAINT "FK_affectations_teacher"
          FOREIGN KEY ("teacher_id") REFERENCES "teachers" ("id"),
        CONSTRAINT "FK_affectations_class"
          FOREIGN KEY ("class_id") REFERENCES "classes" ("id"),
        CONSTRAINT "FK_affectations_room"
          FOREIGN KEY ("room_id") REFERENCES "rooms" ("id")
      )
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_affectations_year_teacher_day"
      ON "affectations" ("academic_year_id", "teacher_id", "day_of_week")
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_affectations_year_class_day"
      ON "affectations" ("academic_year_id", "class_id", "day_of_week")
      WHERE "deleted_at" IS NULL
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_affectations_year_room_day"
      ON "affectations" ("academic_year_id", "room_id", "day_of_week")
      WHERE "deleted_at" IS NULL
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "affectations"`);
  }
}
