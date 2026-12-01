import { Column, Entity, Index, PrimaryColumn } from "typeorm";

/**
 * A message in the transactional outbox. Written with `enqueueMessage` in the same
 * transaction as the data it describes; published by OutboxRelay; deleted by
 * OutboxCleaner after the retention period.
 */
@Entity("outbox_events")
// Partial indexes, declared in the migrations.
@Index("outbox_due_idx", { synchronize: false })
@Index("outbox_published_idx", { synchronize: false })
export class OutboxRecord {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "outbox_events_pkey" })
  id: string;

  @Column({ type: "varchar", length: 100 })
  source: string;

  @Column({ type: "varchar", length: 120 })
  destination: string;

  @Column({ type: "jsonb" })
  payload: unknown;

  @Column({ name: "available_at", type: "timestamptz", default: () => "now()" })
  availableAt: Date;

  @Column({ name: "published_at", type: "timestamptz", nullable: true })
  publishedAt: Date | null;
}
