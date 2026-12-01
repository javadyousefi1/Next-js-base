import { MigrationInterface, QueryRunner } from "typeorm";

export class CreatePose1749470055000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TYPE "pose_name_enum" AS ENUM ('Full body', 'Mid body', 'Upper body', 'Lower body')`,
    );
    await queryRunner.query(`
      CREATE TABLE "pose" (
        "id" uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
        "name" "pose_name_enum" NOT NULL,
        "imageKey" varchar(255) NOT NULL,
        "createdAt" timestamp NOT NULL DEFAULT now()
      )
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('DROP TABLE "pose"');
    await queryRunner.query('DROP TYPE "pose_name_enum"');
  }
}
