import { Column, CreateDateColumn } from "typeorm";

/** queued → completed | failed. "retrying" exists only on rows from before retries were dropped. */
export type JobStatus = "queued" | "retrying" | "completed" | "failed";

/**
 * Processing columns of a row that a background job produces one result for
 * (a catalog item, a generation). Entities extend it; RowJobs reads and writes it.
 */
export abstract class JobRow {
  abstract id: string;

  @Column({ type: "varchar", length: 12, default: "queued" })
  status: JobStatus;

  /** The attempt that is currently allowed to record a result. */
  @Column({ type: "integer", default: 1 })
  attempt: number;

  /** Storage key of the result image, set when the row is completed. */
  @Column({ name: "result_key", type: "varchar", length: 255, nullable: true })
  resultKey: string | null;

  /** When a job for the current attempt was last written to the outbox. */
  @Column({ name: "enqueued_at", type: "timestamptz", default: () => "now()" })
  enqueuedAt: Date;

  /** How many times the reconciler re-enqueued this row after its job was lost. */
  @Column({ name: "recovery_count", type: "integer", default: 0 })
  recoveryCount: number;

  /** Why the row failed, for the seller and for support. */
  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason: string | null;

  /** Credits taken when the row was requested; refunded if it fails. */
  @Column({ name: "credits_charged", type: "integer", default: 0 })
  creditsCharged: number;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
