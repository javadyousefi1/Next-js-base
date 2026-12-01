import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Adds generation requests (step 2), and renames the catalog job queue to
 * `catalog.item.prepare.v1` with the shared `{ id, attempt, deferral }` payload.
 * Unpublished jobs for the old queue are dropped and pending catalog items are
 * marked as long enqueued, so the reconciler re-enqueues them on the new queue.
 */
export class CreateGenerations1749470063000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE generations (
        id uuid CONSTRAINT generations_pkey PRIMARY KEY,
        owner_id uuid NOT NULL
          CONSTRAINT generations_owner_id_fkey REFERENCES users(id) ON DELETE RESTRICT,
        catalog_id uuid NOT NULL
          CONSTRAINT generations_catalog_id_fkey REFERENCES catalog_items(id) ON DELETE RESTRICT,
        model_id uuid NOT NULL
          CONSTRAINT generations_model_id_fkey REFERENCES models(id) ON DELETE RESTRICT,
        pose_id uuid NOT NULL
          CONSTRAINT generations_pose_id_fkey REFERENCES pose(id) ON DELETE RESTRICT,
        background_id uuid NOT NULL
          CONSTRAINT generations_background_id_fkey REFERENCES background(id) ON DELETE RESTRICT,
        inputs jsonb NOT NULL,
        status varchar(12) NOT NULL DEFAULT 'queued'
          CONSTRAINT generations_status_check
          CHECK (status IN ('queued', 'retrying', 'completed', 'failed')),
        attempt integer NOT NULL DEFAULT 1 CONSTRAINT generations_attempt_check CHECK (attempt > 0),
        result_key varchar(255),
        enqueued_at timestamptz NOT NULL DEFAULT now(),
        recovery_count integer NOT NULL DEFAULT 0
          CONSTRAINT generations_recovery_count_check CHECK (recovery_count >= 0),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX generations_owner_created_idx ON generations (owner_id, created_at DESC, id DESC);
      CREATE INDEX generations_pending_enqueued_idx ON generations (enqueued_at)
        WHERE status IN ('queued', 'retrying');

      DELETE FROM outbox_events
        WHERE destination = 'catalog.item.generate.v1' AND published_at IS NULL;
      UPDATE catalog_items SET enqueued_at = now() - interval '1 day'
        WHERE status IN ('queued', 'retrying');
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      DROP TABLE generations;
      DELETE FROM outbox_events
        WHERE destination IN ('catalog.item.prepare.v1', 'generation.create.v1')
          AND published_at IS NULL;
      UPDATE catalog_items SET enqueued_at = now() - interval '1 day'
        WHERE status IN ('queued', 'retrying');
    `);
  }
}
