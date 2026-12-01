import {
  Check,
  Column,
  Entity,
  JoinColumn,
  OneToOne,
  PrimaryColumn,
  UpdateDateColumn,
} from "typeorm";

import { User } from "./user.entity";

/**
 * A user's credit balance. The ledger (WalletTransaction) is the history; this
 * row is the current total, changed only together with a ledger entry while the
 * row is locked (see wallet-ledger.ts). The database refuses a negative balance.
 */
@Entity("wallets")
@Check("wallets_balance_check", "balance >= 0")
export class Wallet {
  @PrimaryColumn({ name: "user_id", type: "uuid", primaryKeyConstraintName: "wallets_pkey" })
  userId: string;

  @OneToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "user_id", foreignKeyConstraintName: "wallets_user_id_fkey" })
  user?: User;

  @Column({ type: "integer", default: 0 })
  balance: number;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
