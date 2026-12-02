import { MigrationInterface, QueryRunner } from "typeorm";

/** What a catalog item is and its fabric, for the catalog prompt (catalog-v2). */
export class AddCatalogGarment1749470066000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      ALTER TABLE catalog_items
        ADD COLUMN garment_type varchar(30),
        ADD COLUMN material varchar(30)
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("ALTER TABLE catalog_items DROP COLUMN garment_type, DROP COLUMN material");
  }
}
