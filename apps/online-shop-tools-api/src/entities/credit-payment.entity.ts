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

import { CreditPackage } from "./credit-package.entity";
import { User } from "./user.entity";

export enum CreditPaymentStatus {
  Initiated = "initiated",
  Paid = "paid",
  Failed = "failed",
  Expired = "expired",
}

/**
 * One purchase of a credit package through ZarinPal. `credits` and `amountToman`
 * are copied from the package when the purchase starts, so later price changes
 * never alter it.
 */
@Entity("credit_payments")
@Check("credit_payments_status_check", `status IN ('initiated', 'paid', 'failed', 'expired')`)
@Index("credit_payments_initiated_idx", { synchronize: false })
export class CreditPayment {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "credit_payments_pkey" })
  id: string;

  @Column({ name: "user_id", type: "uuid" })
  userId: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id", foreignKeyConstraintName: "credit_payments_user_id_fkey" })
  user?: User;

  @Column({ name: "package_id", type: "uuid" })
  packageId: string;

  @ManyToOne(() => CreditPackage, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "package_id", foreignKeyConstraintName: "credit_payments_package_id_fkey" })
  package?: CreditPackage;

  @Column({ type: "integer" })
  credits: number;

  @Column({ name: "amount_toman", type: "integer" })
  amountToman: number;

  @Column({ type: "varchar", length: 10, default: "initiated" })
  status: CreditPaymentStatus;

  /** ZarinPal's payment session ID. */
  @Index("credit_payments_authority_key", { unique: true })
  @Column({ type: "varchar", length: 64, nullable: true })
  authority: string | null;

  /** ZarinPal's reference number, shown to the buyer. */
  @Column({ name: "ref_id", type: "varchar", length: 64, nullable: true })
  refId: string | null;

  @Column({ name: "card_pan", type: "varchar", length: 32, nullable: true })
  cardPan: string | null;

  @Column({ name: "failure_reason", type: "text", nullable: true })
  failureReason: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @Column({ name: "paid_at", type: "timestamptz", nullable: true })
  paidAt: Date | null;
}
