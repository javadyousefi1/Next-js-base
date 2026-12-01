import { CatalogItem } from "../../entities/catalog-item.entity";
import { RowJobs } from "../../jobs/row-jobs";

/** Step 1: prepare a catalog item's photos into one garment image. */
export const catalogJobs = new RowJobs(
  "Catalog item",
  CatalogItem,
  "catalog.item.prepare.v1",
  "catalog.upload",
  "catalog_item",
);
