import { Check, Column, Entity, JoinColumn, ManyToOne, PrimaryColumn, Unique } from "typeorm";

import { CatalogView } from "../modules/catalog/catalog.types";
import { CatalogItem } from "./catalog-item.entity";

/** One original photo of a catalog item: at most one per view. */
@Entity("catalog_images")
@Unique("catalog_images_catalog_id_view_key", ["catalogId", "view"])
@Check("catalog_images_view_check", `view IN ('front', 'back', 'worn')`)
export class CatalogImage {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "catalog_images_pkey" })
  id: string;

  @Column({ name: "catalog_id", type: "uuid" })
  catalogId: string;

  @ManyToOne(() => CatalogItem, (item) => item.images, { onDelete: "CASCADE" })
  @JoinColumn({ name: "catalog_id", foreignKeyConstraintName: "catalog_images_catalog_id_fkey" })
  catalog?: CatalogItem;

  @Column({ type: "varchar", length: 10 })
  view: CatalogView;

  @Column({ name: "original_key", type: "varchar", length: 255 })
  originalKey: string;
}
