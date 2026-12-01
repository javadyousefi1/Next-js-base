import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateBackground1749470057000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "background_name_enum" AS ENUM ('Studio', 'Indoor', 'Outdoor')`,
    );
    await queryRunner.query(`
      CREATE TABLE "background" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" "background_name_enum" NOT NULL,
        "imageKey" varchar(255) NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "background"');
    await queryRunner.query('DROP TYPE "background_name_enum"');
  }
}
