import { MigrationInterface, QueryRunner } from 'typeorm';

/** Les cours ont lieu du lundi (1) au samedi (6), plus seulement jusqu'au vendredi. */
export class AffectationsLundiASamedi1797900000000 implements MigrationInterface {
  name = 'AffectationsLundiASamedi1797900000000';

  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "affectations" DROP CONSTRAINT IF EXISTS "affectations_day_of_week_check"`,
    );
    await queryRunner.query(
      `ALTER TABLE "affectations" ADD CONSTRAINT "affectations_day_of_week_check" CHECK ("day_of_week" BETWEEN 1 AND 6)`,
    );
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "affectations" DROP CONSTRAINT IF EXISTS "affectations_day_of_week_check"`,
    );
    await queryRunner.query(
      `ALTER TABLE "affectations" ADD CONSTRAINT "affectations_day_of_week_check" CHECK ("day_of_week" BETWEEN 1 AND 5)`,
    );
  }
}
