import { Column, Entity, PrimaryColumn, UpdateDateColumn } from "typeorm";

/** An admin-editable setting, like the credit cost of a generation. */
@Entity("settings")
export class Setting {
  @PrimaryColumn({ type: "varchar", length: 50, primaryKeyConstraintName: "settings_pkey" })
  key: string;

  @Column({ type: "jsonb" })
  value: unknown;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
