import { MigrationInterface, QueryRunner } from "typeorm";

/** [key, Persian name, prompt words, hex (null: multicolor), family], in display order. */
const COLORS: [string, string, string, string | null, string][] = [
  ["white", "سفید", "pure white", "#FFFFFF", "neutral"],
  ["off_white", "شیری", "off-white (warm milky white)", "#F5F1E6", "neutral"],
  ["cream", "کرم", "cream", "#EFE3C8", "neutral"],
  ["beige", "بژ", "beige", "#D8C3A0", "neutral"],
  ["light_grey", "طوسی روشن", "light grey", "#C4C4C4", "neutral"],
  ["grey", "طوسی", "medium grey", "#8E8E8E", "neutral"],
  ["charcoal", "ذغالی", "charcoal grey (very dark grey)", "#3C3C3E", "neutral"],
  ["black", "مشکی", "black", "#111111", "neutral"],
  ["camel", "شتری", "camel", "#C19A6B", "brown"],
  ["mocha", "نسکافه‌ای", "mocha (light milky brown)", "#A47D5C", "brown"],
  ["khaki", "خاکی", "khaki (light greyish tan)", "#B8A985", "brown"],
  ["brown", "قهوه‌ای", "brown", "#6F4A2F", "brown"],
  ["chocolate", "شکلاتی", "dark chocolate brown", "#3F2A20", "brown"],
  ["red", "قرمز", "red", "#C8102E", "red"],
  ["cherry", "آلبالویی", "cherry red (deep red)", "#9B1B30", "red"],
  ["burgundy", "زرشکی", "burgundy (dark wine red)", "#6A1B2A", "red"],
  ["pink", "صورتی", "pink", "#E8829B", "pink"],
  ["baby_pink", "صورتی روشن", "light baby pink", "#F4C2CC", "pink"],
  ["dusty_pink", "صورتی چرک", "dusty pink (muted greyish pink)", "#C99A9E", "pink"],
  ["fuchsia", "سرخابی", "fuchsia (bright magenta pink)", "#C2187A", "pink"],
  ["peach", "گلبهی", "peach (soft pinkish orange)", "#F4B7A0", "pink"],
  ["orange", "نارنجی", "orange", "#E8742A", "orange"],
  ["coral", "مرجانی", "coral", "#EE7B67", "orange"],
  ["brick", "آجری", "brick red (terracotta)", "#A44A32", "orange"],
  ["yellow", "زرد", "yellow", "#F2C81B", "yellow"],
  ["mustard", "خردلی", "mustard yellow", "#C99A2E", "yellow"],
  ["lemon", "لیمویی", "pale lemon yellow", "#F4EB8A", "yellow"],
  ["mint", "سبز نعنایی", "mint green", "#A8DCC4", "green"],
  ["sage", "سدری", "sage green (soft greyish green)", "#9CAF93", "green"],
  ["green", "سبز", "green", "#2E8B57", "green"],
  ["emerald", "یشمی", "emerald green (jade)", "#0E7C61", "green"],
  ["olive", "زیتونی", "olive green", "#6B6B32", "green"],
  ["dark_olive", "لجنی", "dark olive green (muddy green)", "#4B4A2C", "green"],
  ["bottle_green", "سبز کله‌غازی", "bottle green (very dark green)", "#1F4D36", "green"],
  ["sky_blue", "آبی آسمانی", "sky blue", "#9CC8E8", "blue"],
  ["denim", "آبی جین", "denim blue", "#4F6D8F", "blue"],
  ["royal_blue", "آبی کاربنی", "royal blue (bright cobalt)", "#2448B8", "blue"],
  ["turquoise", "فیروزه‌ای", "turquoise", "#3EB8B2", "blue"],
  ["petrol", "آبی نفتی", "petrol blue (dark blue-teal)", "#1F4E5F", "blue"],
  ["navy", "سرمه‌ای", "navy blue", "#1E2A48", "blue"],
  ["lilac", "یاسی", "lilac (light lavender)", "#C6A9D6", "purple"],
  ["purple", "بنفش", "purple", "#6B3FA0", "purple"],
  ["plum", "بادمجانی", "aubergine (very dark purple)", "#4A2440", "purple"],
  ["gold", "طلایی", "metallic gold", "#C9A447", "metallic"],
  ["silver", "نقره‌ای", "metallic silver", "#BFC1C2", "metallic"],
  ["multicolor", "چندرنگ / طرح‌دار", "multicolor or patterned", null, "multi"],
];

/** The garment colors the seller picks from, and each catalog item's color (catalog-v4). */
export class CreateColors1749470067000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE colors (
        key varchar(30) NOT NULL,
        name_fa varchar(40) NOT NULL,
        prompt varchar(80) NOT NULL,
        hex char(7),
        family varchar(20) NOT NULL,
        sort_order int NOT NULL,
        active boolean NOT NULL DEFAULT true,
        CONSTRAINT colors_pkey PRIMARY KEY (key),
        CONSTRAINT colors_hex_check CHECK (hex ~ '^#[0-9A-F]{6}$')
      )
    `);
    for (const [index, [key, nameFa, prompt, hex, family]] of COLORS.entries()) {
      await db.query(
        `INSERT INTO colors (key, name_fa, prompt, hex, family, sort_order)
         VALUES ($1, $2, $3, $4, $5, $6)`,
        [key, nameFa, prompt, hex, family, (index + 1) * 10],
      );
    }
    await db.query(`
      ALTER TABLE catalog_items
        ADD COLUMN color varchar(30),
        ADD CONSTRAINT catalog_items_color_fkey FOREIGN KEY (color) REFERENCES colors (key)
          ON UPDATE CASCADE ON DELETE RESTRICT
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query("ALTER TABLE catalog_items DROP COLUMN color");
    await db.query("DROP TABLE colors");
  }
}
