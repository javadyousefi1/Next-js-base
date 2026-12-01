import { Check, Column, CreateDateColumn, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

/** A product sellers buy: this many credits for this many Toman. Managed by admins. */
@Entity("credit_packages")
@Check("credit_packages_credits_check", "credits > 0")
@Check("credit_packages_price_check", "price_toman > 0")
export class CreditPackage {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "credit_packages_pkey" })
  id: string;

  @Column({ type: "varchar", length: 100 })
  name: string;

  @Column({ type: "integer" })
  credits: number;

  @Column({ name: "price_toman", type: "integer" })
  priceToman: number;

  /** Inactive packages cannot be bought but stay linked to past payments. */
  @Column({ type: "boolean", default: true })
  active: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
