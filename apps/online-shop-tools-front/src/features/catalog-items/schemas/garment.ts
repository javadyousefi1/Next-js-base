import { z } from "zod";

/**
 * What a catalog item is and its fabric — the same keys as the backend's
 * `src/modules/catalog/garment.ts` (fixed lists; labels in `messages/fa.json` → `Garment`).
 * Clothing only for now.
 */
export const GARMENT_CATEGORIES = ["top", "outerwear", "bottom", "full_body"] as const;
export type GarmentCategory = (typeof GARMENT_CATEGORIES)[number];

/** Each type and its category, in the order the form lists them. */
export const GARMENT_TYPES = {
  t_shirt: "top",
  polo: "top",
  shirt: "top",
  blouse: "top",
  sweatshirt: "top",
  hoodie: "top",
  sweater: "top",
  tank_top: "top",
  vest: "top",
  jacket: "outerwear",
  puffer: "outerwear",
  blazer: "outerwear",
  cardigan: "outerwear",
  manteau: "outerwear",
  trench_coat: "outerwear",
  coat: "outerwear",
  jeans: "bottom",
  trousers: "bottom",
  sweatpants: "bottom",
  shorts: "bottom",
  skirt: "bottom",
  leggings: "bottom",
  dress: "full_body",
  jumpsuit: "full_body",
} as const satisfies Record<string, GarmentCategory>;
export type GarmentType = keyof typeof GARMENT_TYPES;
// Object.keys loses the key type; the keys are exactly GarmentType by construction.
// eslint-disable-next-line typescript/no-unsafe-type-assertion -- see above
export const GARMENT_TYPE_KEYS = Object.keys(GARMENT_TYPES) as [GarmentType, ...GarmentType[]];

export const GARMENT_MATERIALS = [
  "cotton",
  "french_terry",
  "teddy",
  "velvet",
  "lame",
  "denim",
  "linen",
  "knit",
  "leather",
  "satin",
  "chiffon",
  "corduroy",
  "polyester",
  "spandex",
  "other",
] as const;
export type GarmentMaterial = (typeof GARMENT_MATERIALS)[number];

/** In a backend response: a type or material this panel does not know yet shows as unknown. */
export const garmentTypeSchema = z.enum(GARMENT_TYPE_KEYS).nullable().catch(null);
export const garmentMaterialSchema = z.enum(GARMENT_MATERIALS).nullable().catch(null);

/** The types of one category, in form order. */
export function garmentTypesOf(category: GarmentCategory): GarmentType[] {
  return GARMENT_TYPE_KEYS.filter((type) => GARMENT_TYPES[type] === category);
}
