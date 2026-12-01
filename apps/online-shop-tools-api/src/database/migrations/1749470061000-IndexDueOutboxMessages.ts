import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * The relay now claims due messages for every destination in one query ordered by
 * `available_at`, so the pending-message index no longer leads with `destination`.
 */
export class IndexDueOutboxMessages1749470061000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE INDEX outbox_due_idx ON outbox_events (available_at, id) WHERE published_at IS NULL;
      DROP INDEX outbox_ready_idx;
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE INDEX outbox_ready_idx ON outbox_events (destination, available_at, id)
        WHERE published_at IS NULL;
      DROP INDEX outbox_due_idx;
    `);
  }
}
