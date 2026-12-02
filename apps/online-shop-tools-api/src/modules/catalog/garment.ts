import { CatalogAudience } from "./catalog.types";

/**
 * What a catalog item is, so the AI knows exactly what to draw. Fixed in code: each
 * entry carries the English words the prompt uses. The admin panel mirrors the keys
 * (`features/catalog-items/schemas/garment.ts`) with Persian labels.
 * Clothing only for now (no sets, shoes, hats, eyewear or bags).
 */
export enum GarmentCategory {
  Top = "top",
  Outerwear = "outerwear",
  Bottom = "bottom",
  FullBody = "full_body",
}

/** Each type: its category and how the prompt names it. */
export const GARMENT_TYPES = {
  // Top
  t_shirt: { category: GarmentCategory.Top, prompt: "T-shirt" },
  polo: { category: GarmentCategory.Top, prompt: "polo shirt" },
  shirt: { category: GarmentCategory.Top, prompt: "button-up shirt" },
  blouse: { category: GarmentCategory.Top, prompt: "blouse" },
  sweatshirt: { category: GarmentCategory.Top, prompt: "sweatshirt (crew neck, no hood)" },
  hoodie: { category: GarmentCategory.Top, prompt: "hoodie" },
  sweater: { category: GarmentCategory.Top, prompt: "knit sweater" },
  tank_top: { category: GarmentCategory.Top, prompt: "tank top or crop top" },
  vest: { category: GarmentCategory.Top, prompt: "vest" },
  // Outerwear: worn over another top
  jacket: { category: GarmentCategory.Outerwear, prompt: "jacket" },
  puffer: { category: GarmentCategory.Outerwear, prompt: "puffer jacket" },
  blazer: { category: GarmentCategory.Outerwear, prompt: "blazer" },
  cardigan: { category: GarmentCategory.Outerwear, prompt: "cardigan" },
  manteau: {
    category: GarmentCategory.Outerwear,
    prompt: "manteau (a loose women's overcoat, worn in Iran)",
  },
  trench_coat: { category: GarmentCategory.Outerwear, prompt: "trench coat" },
  coat: { category: GarmentCategory.Outerwear, prompt: "overcoat" },
  // Bottom
  jeans: { category: GarmentCategory.Bottom, prompt: "pair of jeans" },
  trousers: { category: GarmentCategory.Bottom, prompt: "pair of trousers" },
  sweatpants: { category: GarmentCategory.Bottom, prompt: "pair of sweatpants (joggers)" },
  shorts: { category: GarmentCategory.Bottom, prompt: "pair of shorts" },
  skirt: { category: GarmentCategory.Bottom, prompt: "skirt" },
  leggings: { category: GarmentCategory.Bottom, prompt: "pair of leggings" },
  // Full body
  dress: { category: GarmentCategory.FullBody, prompt: "dress" },
  jumpsuit: { category: GarmentCategory.FullBody, prompt: "jumpsuit" },
} as const satisfies Record<string, { category: GarmentCategory; prompt: string }>;

export type GarmentType = keyof typeof GARMENT_TYPES;
export const GARMENT_TYPE_KEYS = Object.keys(GARMENT_TYPES) as GarmentType[];

/** Each material: how the prompt describes its look, so the texture is drawn right. */
export const GARMENT_MATERIALS = {
  cotton: "cotton jersey, matte and smooth",
  french_terry: "cotton French terry (fleece-back cotton), matte with a soft, dense surface",
  teddy: "plush teddy fleece, with a soft, fuzzy, deep pile",
  velvet: "velvet, with a short dense pile and a soft sheen that changes with the light",
  lame: "metallic lamé, with a reflective, shimmering surface",
  denim: "denim, with its visible diagonal twill weave",
  linen: "linen, with its natural slubby texture and soft creases",
  knit: "knitted yarn (wool or similar), with visible knit stitches",
  leather: "leather, with its natural grain and soft highlights",
  satin: "satin or silk, smooth and glossy with a fluid drape",
  chiffon: "light, sheer chiffon",
  corduroy: "corduroy, with visible vertical ribs (wales)",
  polyester: "polyester, smooth with a slight sheen",
  spandex: "a stretchy spandex blend, smooth and close-fitting",
  other: null,
} as const satisfies Record<string, string | null>;

export type GarmentMaterial = keyof typeof GARMENT_MATERIALS;
export const GARMENT_MATERIAL_KEYS = Object.keys(GARMENT_MATERIALS) as GarmentMaterial[];

/** What step 1 needs to know about the item besides its photos. */
export interface CatalogGarment {
  audience: CatalogAudience;
  garmentType: GarmentType;
  material: GarmentMaterial;
  /** A key of the `colors` table. */
  color: string;
}

export function garmentCategory(type: GarmentType): GarmentCategory {
  return GARMENT_TYPES[type].category;
}
