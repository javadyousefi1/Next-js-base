import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Lets the reconciler find pending images whose queue message was lost.
 * Both defaults are non-volatile, so PostgreSQL adds the columns without a table rewrite.
 */
export class AddCatalogImageRecovery1749470060000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE catalog_images
        ADD COLUMN enqueued_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN recovery_count integer NOT NULL DEFAULT 0
          CONSTRAINT catalog_images_recovery_count_check CHECK (recovery_count >= 0);
      CREATE INDEX catalog_images_pending_enqueued_idx ON catalog_images (enqueued_at)
        WHERE status IN ('queued', 'retrying');
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP INDEX catalog_images_pending_enqueued_idx;
      ALTER TABLE catalog_images DROP COLUMN recovery_count, DROP COLUMN enqueued_at;
    `);
  }
}
