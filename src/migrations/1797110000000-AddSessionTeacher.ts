import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionTeacher1797110000000 implements MigrationInterface {
  name = 'AddSessionTeacher1797110000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    // Les installations synchronisées possèdent déjà les séances, contrairement
    // aux installations utilisant uniquement les migrations historiques.
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "teaching_sessions" (
      "id" uuid NOT NULL PRIMARY KEY,
      "class_id" varchar NOT NULL,
      "course_id" varchar NOT NULL,
      "session_date" varchar(10) NOT NULL,
      "start_time" varchar(5) NOT NULL,
      "duration_minutes" integer NOT NULL,
      "created_at" timestamp NOT NULL DEFAULT now(),
      "updated_at" timestamp NOT NULL DEFAULT now(),
      "deleted_at" timestamp
    )`);
    await queryRunner.query(
      `ALTER TABLE "teaching_sessions" ADD COLUMN IF NOT EXISTS "teacher_id" varchar NOT NULL DEFAULT ''`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_class_date" ON "teaching_sessions" ("class_id", "session_date")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_class_course" ON "teaching_sessions" ("class_id", "course_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_teacher_date" ON "teaching_sessions" ("teacher_id", "session_date")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `DROP INDEX IF EXISTS "IDX_teaching_sessions_teacher_date"`,
    );
    await queryRunner.query(
      `ALTER TABLE "teaching_sessions" DROP COLUMN "teacher_id"`,
    );
  }
}
