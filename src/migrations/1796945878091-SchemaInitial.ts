import { MigrationInterface, QueryRunner } from 'typeorm';

export class SchemaInitial1796945878091 implements MigrationInterface {
  name = 'SchemaInitial1796945878091';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "jetons_reinitialisation" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "utilisateur_id" uuid NOT NULL, "empreinte_jeton" character varying NOT NULL, "expire_le" TIMESTAMP WITH TIME ZONE NOT NULL, "utilise_le" TIMESTAMP WITH TIME ZONE, "cree_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_084681a2050be24de233e155d5d" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_jetons_reinitialisation_utilisateur" ON "jetons_reinitialisation"  ("utilisateur_id") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_jetons_reinitialisation_empreinte" ON "jetons_reinitialisation"  ("empreinte_jeton") `,
    );
    await queryRunner.query(
      `CREATE TABLE "sessions" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "utilisateur_id" uuid NOT NULL, "famille" uuid NOT NULL, "empreinte_jeton" character varying NOT NULL, "expire_le" TIMESTAMP WITH TIME ZONE NOT NULL, "utilise_le" TIMESTAMP WITH TIME ZONE, "revoque_le" TIMESTAMP WITH TIME ZONE, "agent_utilisateur" character varying, "ip" character varying, "cree_le" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), CONSTRAINT "PK_3238ef96f18b355b671619111bc" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_sessions_famille" ON "sessions"  ("famille") `,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_sessions_empreinte" ON "sessions"  ("empreinte_jeton") `,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."bornes_statut_enum" AS ENUM('EN_ATTENTE', 'ACTIVE', 'REVOQUEE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "bornes" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "nom" character varying NOT NULL, "emplacement" character varying, "statut" "public"."bornes_statut_enum" NOT NULL DEFAULT 'EN_ATTENTE', "code_appairage_hache" character varying, "code_appairage_chiffre" character varying, "jeton_appareil_hache" character varying, "derniere_activite_le" TIMESTAMP WITH TIME ZONE, "cree_le" TIMESTAMP NOT NULL DEFAULT now(), "modifie_le" TIMESTAMP NOT NULL DEFAULT now(), "supprime_le" TIMESTAMP, CONSTRAINT "PK_83fdbb031496cc92d037c35a611" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TABLE "courses" ("id" SERIAL NOT NULL, "title" character varying NOT NULL, "description" text NOT NULL, CONSTRAINT "PK_3f70a487cc718ad8eda4e6d58c9" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."utilisateurs_role_enum" AS ENUM('ADMIN', 'PROFESSEUR', 'GESTIONNAIRE')`,
    );
    await queryRunner.query(
      `CREATE TABLE "utilisateurs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "email" character varying NOT NULL, "prenom" character varying NOT NULL, "nom" character varying NOT NULL, "role" "public"."utilisateurs_role_enum" NOT NULL, "actif" boolean NOT NULL DEFAULT true, "mot_de_passe_hache" character varying, "doit_changer_mot_de_passe" boolean NOT NULL DEFAULT true, "echecs_connexion" integer NOT NULL DEFAULT '0', "verrouille_jusqua" TIMESTAMP WITH TIME ZONE, "sessions_valides_depuis" TIMESTAMP WITH TIME ZONE, "cree_le" TIMESTAMP NOT NULL DEFAULT now(), "modifie_le" TIMESTAMP NOT NULL DEFAULT now(), "supprime_le" TIMESTAMP, CONSTRAINT "PK_d3c39b551c51a0bdc76e07b9197" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_utilisateurs_email_non_supprime" ON "utilisateurs"  ("email") WHERE "supprime_le" IS NULL`,
    );
    await queryRunner.query(
      `CREATE TABLE "professeurs" ("id" uuid NOT NULL DEFAULT uuid_generate_v4(), "utilisateur_id" uuid NOT NULL, "telephone" character varying, "cree_le" TIMESTAMP NOT NULL DEFAULT now(), "modifie_le" TIMESTAMP NOT NULL DEFAULT now(), "supprime_le" TIMESTAMP, CONSTRAINT "UQ_87d505f510fc971e22f5799b902" UNIQUE ("utilisateur_id"), CONSTRAINT "REL_87d505f510fc971e22f5799b90" UNIQUE ("utilisateur_id"), CONSTRAINT "PK_94a7951417ef8c31b1f452ba025" PRIMARY KEY ("id"))`,
    );
    await queryRunner.query(
      `CREATE UNIQUE INDEX "UQ_professeurs_telephone_non_supprime" ON "professeurs"  ("telephone") WHERE "supprime_le" IS NULL AND "telephone" IS NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "professeurs" ADD CONSTRAINT "FK_87d505f510fc971e22f5799b902" FOREIGN KEY ("utilisateur_id") REFERENCES "utilisateurs"("id") ON DELETE NO ACTION ON UPDATE NO ACTION`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TABLE "professeurs" DROP CONSTRAINT "FK_87d505f510fc971e22f5799b902"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."UQ_professeurs_telephone_non_supprime"`,
    );
    await queryRunner.query(`DROP TABLE "professeurs"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_utilisateurs_email_non_supprime"`,
    );
    await queryRunner.query(`DROP TABLE "utilisateurs"`);
    await queryRunner.query(`DROP TYPE "public"."utilisateurs_role_enum"`);
    await queryRunner.query(`DROP TABLE "courses"`);
    await queryRunner.query(`DROP TABLE "bornes"`);
    await queryRunner.query(`DROP TYPE "public"."bornes_statut_enum"`);
    await queryRunner.query(`DROP INDEX "public"."UQ_sessions_empreinte"`);
    await queryRunner.query(`DROP INDEX "public"."IDX_sessions_famille"`);
    await queryRunner.query(`DROP TABLE "sessions"`);
    await queryRunner.query(
      `DROP INDEX "public"."UQ_jetons_reinitialisation_empreinte"`,
    );
    await queryRunner.query(
      `DROP INDEX "public"."IDX_jetons_reinitialisation_utilisateur"`,
    );
    await queryRunner.query(`DROP TABLE "jetons_reinitialisation"`);
  }
}
