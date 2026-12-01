import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateCatalogAndOutbox1749470058000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE catalog_items (
        id uuid PRIMARY KEY,
        owner_id uuid NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
        audience varchar(10) NOT NULL CHECK (audience IN ('women', 'men', 'girls', 'boys')),
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE INDEX catalog_items_owner_created_idx ON catalog_items (owner_id, created_at DESC, id DESC);

      CREATE TABLE catalog_images (
        id uuid PRIMARY KEY,
        catalog_id uuid NOT NULL REFERENCES catalog_items(id) ON DELETE CASCADE,
        view varchar(10) NOT NULL CHECK (view IN ('front', 'back', 'worn')),
        original_key varchar(255) NOT NULL,
        processed_key varchar(255),
        status varchar(12) NOT NULL DEFAULT 'queued' CHECK (status IN ('queued', 'retrying', 'completed', 'failed')),
        attempt integer NOT NULL DEFAULT 1 CHECK (attempt > 0),
        UNIQUE (catalog_id, view)
      );

      CREATE TABLE outbox_events (
        id uuid PRIMARY KEY,
        source varchar(100) NOT NULL,
        destination varchar(120) NOT NULL,
        payload jsonb NOT NULL,
        available_at timestamptz NOT NULL DEFAULT now(),
        published_at timestamptz
      );
      CREATE INDEX outbox_ready_idx ON outbox_events (destination, available_at, id) WHERE published_at IS NULL;
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("DROP TABLE outbox_events, catalog_images, catalog_items");
  }
}
