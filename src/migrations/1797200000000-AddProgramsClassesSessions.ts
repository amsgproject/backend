import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddProgramsClassesSessions1797200000000 implements MigrationInterface {
  name = 'AddProgramsClassesSessions1797200000000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "classes" ("id" uuid NOT NULL, "name" character varying NOT NULL, "has_description" boolean NOT NULL DEFAULT false, "description_text" text NOT NULL DEFAULT '', "has_assigned_program" boolean NOT NULL DEFAULT false, "assigned_program_id" character varying NOT NULL DEFAULT '', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_e207aa15404e9b2ce35910f9f7f" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_classes_assigned_program_id" ON "classes"  ("assigned_program_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_classes_name_active" ON "classes"  ("name") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "programs" ("id" uuid NOT NULL, "title" character varying NOT NULL, "has_description" boolean NOT NULL DEFAULT false, "description_text" text NOT NULL DEFAULT '', "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_d43c664bcaafc0e8a06dfd34e05" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "program_teachings" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "program_id" uuid NOT NULL, "course_id" character varying NOT NULL, "annual_hours" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_1f140d4cec6e5fadc256689b3b1" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_program_teachings_program_course_active" ON "program_teachings"  ("program_id", "course_id") WHERE "deleted_at" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE IF NOT EXISTS "teaching_sessions" ("id" uuid NOT NULL, "class_id" character varying NOT NULL, "course_id" character varying NOT NULL, "session_date" character varying(10) NOT NULL, "start_time" character varying(5) NOT NULL, "duration_minutes" integer NOT NULL, "created_at" TIMESTAMP NOT NULL DEFAULT now(), "updated_at" TIMESTAMP NOT NULL DEFAULT now(), "deleted_at" TIMESTAMP, CONSTRAINT "PK_c894279ceb89f3278a7716219a3" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_class_course" ON "teaching_sessions"  ("class_id", "course_id") `,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_class_date" ON "teaching_sessions"  ("class_id", "session_date") `,
    );
    await queryRunner.query(
      `DO $$ BEGIN
         ALTER TABLE "program_teachings" ADD CONSTRAINT "FK_f56bde6c9a02f141dda20e153f6" FOREIGN KEY ("program_id") REFERENCES "programs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION;
       EXCEPTION WHEN duplicate_object THEN NULL;
       END $$`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "program_teachings" DROP CONSTRAINT IF EXISTS "FK_f56bde6c9a02f141dda20e153f6"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_teaching_sessions_class_date"`,
    );
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_teaching_sessions_class_course"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "teaching_sessions"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."UQ_program_teachings_program_course_active"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "program_teachings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "programs"`);
    await queryRunner.query(`DROP INDEX IF EXISTS "public"."UQ_classes_name_active"`);
    await queryRunner.query(
      `DROP INDEX IF EXISTS "public"."IDX_classes_assigned_program_id"`,
    );
    await queryRunner.query(`DROP TABLE IF EXISTS "classes"`);
  }
}
