import { MigrationInterface, QueryRunner } from 'typeorm';

export class AddSessionClockings1797130000000 implements MigrationInterface {
  name = 'AddSessionClockings1797130000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "session_clockings" (
      "id" uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
      "session_id" uuid NOT NULL,
      "teacher_id" uuid NOT NULL,
      "terminal_id" uuid NOT NULL,
      "recorded_at" timestamptz NOT NULL,
      "scheduled_minutes" integer NOT NULL,
      "credited_minutes" integer NOT NULL,
      "cancelled_at" timestamptz
    )`);
    await queryRunner.query(
      `CREATE UNIQUE INDEX IF NOT EXISTS "UQ_session_clockings_session" ON "session_clockings" ("session_id")`,
    );
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_session_clockings_teacher" ON "session_clockings" ("teacher_id")`,
    );
    await queryRunner.query(`CREATE TABLE IF NOT EXISTS "clocking_attempts" (
      "id" uuid NOT NULL DEFAULT gen_random_uuid() PRIMARY KEY,
      "user_id" uuid NOT NULL,
      "recorded_at" timestamptz NOT NULL,
      "rejection_code" varchar NOT NULL
    )`);
    await queryRunner.query(
      `CREATE INDEX IF NOT EXISTS "IDX_clocking_attempts_user_recorded" ON "clocking_attempts" ("user_id", "recorded_at")`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "clocking_attempts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "session_clockings"`);
  }
}
