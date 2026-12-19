import { MigrationInterface, QueryRunner } from 'typeorm';

export class AssignTeacherToSessions1797300000000 implements MigrationInterface {
  name = 'AssignTeacherToSessions1797300000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      'ALTER TABLE "teaching_sessions" ADD COLUMN IF NOT EXISTS "teacher_user_id" uuid',
    );
    await queryRunner.query(
      `DO $$ BEGIN
         ALTER TABLE "teaching_sessions" ADD CONSTRAINT "FK_teaching_sessions_teacher_user" FOREIGN KEY ("teacher_user_id") REFERENCES "users" ("id");
       EXCEPTION WHEN duplicate_object THEN NULL;
       END $$`,
    );
    await queryRunner.query(
      'CREATE INDEX IF NOT EXISTS "IDX_teaching_sessions_teacher_date" ON "teaching_sessions" ("teacher_user_id", "session_date")',
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP INDEX IF EXISTS "IDX_teaching_sessions_teacher_date"');
    await queryRunner.query(
      'ALTER TABLE "teaching_sessions" DROP CONSTRAINT IF EXISTS "FK_teaching_sessions_teacher_user"',
    );
    await queryRunner.query(
      'ALTER TABLE "teaching_sessions" DROP COLUMN IF EXISTS "teacher_user_id"',
    );
  }
}
