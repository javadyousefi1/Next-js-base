import {
  Check,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  OneToMany,
  PrimaryColumn,
  Column,
} from "typeorm";

import { JobRow } from "../jobs/job-row";
import { CatalogAudience } from "../modules/catalog/catalog.types";
import { GarmentMaterial, GarmentType } from "../modules/catalog/garment";
import { CatalogImage } from "./catalog-image.entity";
import { Color } from "./color.entity";
import { User } from "./user.entity";

/**
 * A garment in a seller's private catalog. Its originals (CatalogImage) are sent to
 * the AI together as one job (step 1), which produces one prepared garment image
 * (`resultKey`). Generations (step 2) use that image.
 */
@Entity("catalog_items")
@Check("catalog_items_audience_check", `audience IN ('women', 'men', 'girls', 'boys')`)
@Check("catalog_items_status_check", `status IN ('queued', 'retrying', 'completed', 'failed')`)
@Check("catalog_items_attempt_check", "attempt > 0")
@Check("catalog_items_recovery_count_check", "recovery_count >= 0")
// Declared in the migrations: one has descending columns, one is partial.
@Index("catalog_items_owner_created_idx", { synchronize: false })
@Index("catalog_items_pending_enqueued_idx", { synchronize: false })
export class CatalogItem extends JobRow {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "catalog_items_pkey" })
  id: string;

  @Column({ name: "owner_id", type: "uuid" })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "owner_id", foreignKeyConstraintName: "catalog_items_owner_id_fkey" })
  owner?: User;

  @Column({ type: "varchar", length: 10 })
  audience: CatalogAudience;

  /**
   * What the item is and its fabric (`garment.ts`), for the prompt. Null only on items
   * created before they existed. No CHECK: the lists live in code and will grow.
   */
  @Column({ name: "garment_type", type: "varchar", length: 30, nullable: true })
  garmentType: GarmentType | null;

  @Column({ type: "varchar", length: 30, nullable: true })
  material: GarmentMaterial | null;

  /** The seller's color (`colors.key`). Null only on items created before colors existed. */
  @Column({ type: "varchar", length: 30, nullable: true })
  color: string | null;

  @ManyToOne(() => Color, { onDelete: "RESTRICT", onUpdate: "CASCADE" })
  @JoinColumn({
    name: "color",
    referencedColumnName: "key",
    foreignKeyConstraintName: "catalog_items_color_fkey",
  })
  colorDetails?: Color | null;

  @OneToMany(() => CatalogImage, (image) => image.catalog)
  images: CatalogImage[];
}
