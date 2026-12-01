import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * A catalog item is now processed as one job: all its originals go to the image
 * generator together and it gets a single result. Processing state moves from
 * catalog_images to catalog_items.
 *
 * Existing items are queued again with an old `enqueued_at`, so the reconciler
 * generates their single result from the kept originals. Per-view outputs of the
 * old design stay in storage unreferenced. Their unpublished jobs are removed.
 */
export class GenerateOneResultPerCatalogItem1749470062000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE catalog_items
        ADD COLUMN status varchar(12) NOT NULL DEFAULT 'queued'
          CONSTRAINT catalog_items_status_check
          CHECK (status IN ('queued', 'retrying', 'completed', 'failed')),
        ADD COLUMN attempt integer NOT NULL DEFAULT 1
          CONSTRAINT catalog_items_attempt_check CHECK (attempt > 0),
        ADD COLUMN result_key varchar(255),
        ADD COLUMN enqueued_at timestamptz NOT NULL DEFAULT now(),
        ADD COLUMN recovery_count integer NOT NULL DEFAULT 0
          CONSTRAINT catalog_items_recovery_count_check CHECK (recovery_count >= 0);
      UPDATE catalog_items SET enqueued_at = now() - interval '1 day';
      CREATE INDEX catalog_items_pending_enqueued_idx ON catalog_items (enqueued_at)
        WHERE status IN ('queued', 'retrying');

      DELETE FROM outbox_events
        WHERE destination = 'catalog.image.optimize.v1' AND published_at IS NULL;

      DROP INDEX catalog_images_pending_enqueued_idx;
      ALTER TABLE catalog_images
        DROP COLUMN processed_key,
        DROP COLUMN status,
        DROP COLUMN attempt,
        DROP COLUMN enqueued_at,
        DROP COLUMN recovery_count;
    `);
  }

  /** Restores per-image state as freshly queued; the old reconciler then reprocesses each view. */
  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE catalog_images
        ADD COLUMN processed_key varchar(255),
        ADD COLUMN status varchar(12) NOT NULL DEFAULT 'queued'
          CONSTRAINT catalog_images_status_check
          CHECK (status IN ('queued', 'retrying', 'completed', 'failed')),
        ADD COLUMN attempt integer NOT NULL DEFAULT 1
          CONSTRAINT catalog_images_attempt_check CHECK (attempt > 0),
        ADD COLUMN enqueued_at timestamptz NOT NULL DEFAULT now() - interval '1 day',
        ADD COLUMN recovery_count integer NOT NULL DEFAULT 0
          CONSTRAINT catalog_images_recovery_count_check CHECK (recovery_count >= 0);
      ALTER TABLE catalog_images ALTER COLUMN enqueued_at SET DEFAULT now();
      CREATE INDEX catalog_images_pending_enqueued_idx ON catalog_images (enqueued_at)
        WHERE status IN ('queued', 'retrying');

      DELETE FROM outbox_events
        WHERE destination = 'catalog.item.generate.v1' AND published_at IS NULL;

      DROP INDEX catalog_items_pending_enqueued_idx;
      ALTER TABLE catalog_items
        DROP COLUMN status,
        DROP COLUMN attempt,
        DROP COLUMN result_key,
        DROP COLUMN enqueued_at,
        DROP COLUMN recovery_count;
    `);
  }
}
