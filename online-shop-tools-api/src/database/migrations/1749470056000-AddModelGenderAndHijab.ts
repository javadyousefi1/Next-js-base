import { MigrationInterface, QueryRunner } from "typeorm";

export class AddModelGenderAndHijab1749470056000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE TYPE "model_gender_enum" AS ENUM ('male', 'female')`);
    await queryRunner.query(`
      ALTER TABLE "models"
      ADD COLUMN "gender" "model_gender_enum",
      ADD COLUMN "hasHijab" boolean
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('ALTER TABLE "models" DROP COLUMN "hasHijab", DROP COLUMN "gender"');
    await queryRunner.query('DROP TYPE "model_gender_enum"');
  }
}
