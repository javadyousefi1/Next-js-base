import { MigrationInterface, QueryRunner } from "typeorm";

/** Lets the hourly prune find published events without scanning the whole table. */
export class IndexPublishedOutboxEvents1749470059000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(
      "CREATE INDEX outbox_published_idx ON outbox_events (published_at) WHERE published_at IS NOT NULL",
    );
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("DROP INDEX outbox_published_idx");
  }
}
