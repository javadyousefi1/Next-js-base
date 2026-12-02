import { Check, Column, Entity, PrimaryColumn } from "typeorm";

/**
 * A garment color the seller picks for a catalog item (`catalog_items.color`). Seeded
 * by the CreateColors migration; the prompt uses `prompt` and `hex`, the panels show
 * `nameFa` and a swatch. A color is never deleted (items point to it): deactivate it.
 */
@Entity("colors")
@Check("colors_hex_check", `hex ~ '^#[0-9A-F]{6}$'`)
export class Color {
  @PrimaryColumn({ type: "varchar", length: 30, primaryKeyConstraintName: "colors_pkey" })
  key: string;

  @Column({ name: "name_fa", type: "varchar", length: 40 })
  nameFa: string;

  /** How the prompt names the color, in English. */
  @Column({ type: "varchar", length: 80 })
  prompt: string;

  /** The shade the item should match; null for multicolor/patterned (the photos decide). */
  @Column({ type: "char", length: 7, nullable: true })
  hex: string | null;

  /** neutral, brown, red, pink, orange, yellow, green, blue, purple, metallic or multi. */
  @Column({ type: "varchar", length: 20 })
  family: string;

  @Column({ name: "sort_order", type: "int" })
  sortOrder: number;

  @Column({ type: "boolean", default: true })
  active: boolean;
}
