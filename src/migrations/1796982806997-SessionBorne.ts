import { MigrationInterface, QueryRunner } from 'typeorm';

export class SessionBorne1796982806997 implements MigrationInterface {
  name = 'SessionBorne1796982806997';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bornes" ADD "jeton_expire_le" TIMESTAMP WITH TIME ZONE`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "bornes" DROP COLUMN "jeton_expire_le"`,
    );
  }
}
