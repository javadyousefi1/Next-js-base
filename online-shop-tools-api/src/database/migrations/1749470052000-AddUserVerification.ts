import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Users are now created as soon as they request an OTP (so the number is
 * kept even if the SMS never arrives) and only marked verified once they
 * enter the code. Every existing row was created after a successful
 * verification, so it is backfilled as verified.
 */
export class AddUserVerification1749470052000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      ALTER TABLE "users"
        ADD COLUMN IF NOT EXISTS "isVerified" boolean NOT NULL DEFAULT false,
        ADD COLUMN IF NOT EXISTS "verifiedAt" timestamptz NULL,
        ADD COLUMN IF NOT EXISTS "lastOtpRequestedAt" timestamptz NULL
    `);
    await queryRunner.query(`
      UPDATE "users"
         SET "isVerified" = true,
             "verifiedAt" = COALESCE("verifiedAt", "createdAt" AT TIME ZONE 'UTC')
       WHERE "isVerified" = false
    `);
    await queryRunner.query(`
      CREATE INDEX IF NOT EXISTS "IDX_users_isVerified" ON "users" ("isVerified")
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP INDEX IF EXISTS "IDX_users_isVerified"`);
    await queryRunner.query(`
      ALTER TABLE "users"
        DROP COLUMN IF EXISTS "lastOtpRequestedAt",
        DROP COLUMN IF EXISTS "verifiedAt",
        DROP COLUMN IF EXISTS "isVerified"
    `);
  }
}
