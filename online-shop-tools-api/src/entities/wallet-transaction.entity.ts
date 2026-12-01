import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
} from "typeorm";

import { User } from "./user.entity";

export enum WalletTransactionType {
  SignupBonus = "signup_bonus",
  Purchase = "purchase",
  Charge = "charge",
  Refund = "refund",
  AdminAdjustment = "admin_adjustment",
}

/**
 * One entry of the credit ledger. Entries are only ever added, never changed.
 * `amount` is positive for credits in and negative for credits out. One entry per
 * (type, reference) is enforced by a unique index, so a charge, refund or
 * purchase can never be applied twice.
 */
@Entity("wallet_transactions")
@Check("wallet_transactions_amount_check", "amount <> 0")
@Check(
  "wallet_transactions_type_check",
  `type IN ('signup_bonus', 'purchase', 'charge', 'refund', 'admin_adjustment')`,
)
// Declared in the migration: the unique index is partial, the other has a descending column.
@Index("wallet_transactions_reference_key", { synchronize: false })
@Index("wallet_transactions_user_created_idx", { synchronize: false })
export class WalletTransaction {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "wallet_transactions_pkey" })
  id: string;

  @Column({ name: "user_id", type: "uuid" })
  userId: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id", foreignKeyConstraintName: "wallet_transactions_user_id_fkey" })
  user?: User;

  @Column({ type: "integer" })
  amount: number;

  /** The wallet balance right after this entry. */
  @Column({ name: "balance_after", type: "integer" })
  balanceAfter: number;

  @Column({ type: "varchar", length: 20 })
  type: WalletTransactionType;

  /** What the entry is about, like "generation" or "credit_payment". */
  @Column({ name: "reference_type", type: "varchar", length: 30, nullable: true })
  referenceType: string | null;

  @Column({ name: "reference_id", type: "uuid", nullable: true })
  referenceId: string | null;

  @Column({ type: "text", nullable: true })
  note: string | null;

  /** The admin who made a manual adjustment. */
  @Column({ name: "created_by", type: "uuid", nullable: true })
  createdBy: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;
}
