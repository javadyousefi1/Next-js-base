import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateModels1749470053000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      CREATE TABLE "models" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" varchar(100) NOT NULL,
        "creatorId" uuid,
        "front" bytea NOT NULL,
        "left" bytea NOT NULL,
        "right" bytea NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now(),
        CONSTRAINT "FK_models_creator" FOREIGN KEY ("creatorId") REFERENCES "users" ("id") ON DELETE RESTRICT
      )
    `);
    await queryRunner.query('CREATE INDEX "IDX_models_creatorId" ON "models" ("creatorId")');
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "models"');
  }
}
