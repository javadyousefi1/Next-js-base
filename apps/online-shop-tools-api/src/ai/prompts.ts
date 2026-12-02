import { CatalogAudience, CatalogView } from "../modules/catalog/catalog.types";
import {
  CatalogGarment,
  GARMENT_MATERIALS,
  GARMENT_TYPES,
  GarmentCategory,
} from "../modules/catalog/garment";

/**
 * Prompts sent to the image model. Change the text → bump the version: every
 * ai_calls row stores the version and the full prompt, so results stay comparable.
 */
export const CATALOG_PROMPT_VERSION = "catalog-v4";

/** The catalog sheet's three panels side by side: landscape. The code cuts it into the three panels. */
export const CATALOG_SHEET_SIZE = "1536x1024";

const VIEW_ROLES: Record<CatalogView, string> = {
  [CatalogView.Front]: "the garment from the front",
  [CatalogView.Back]: "the garment from the back",
  [CatalogView.Worn]: "the garment worn by a person",
};

const AUDIENCE: Record<CatalogAudience, { owner: string; figure: string }> = {
  [CatalogAudience.Women]: { owner: "women's", figure: "an adult woman" },
  [CatalogAudience.Men]: { owner: "men's", figure: "an adult man" },
  [CatalogAudience.Girls]: { owner: "girls'", figure: "a young girl" },
  [CatalogAudience.Boys]: { owner: "boys'", figure: "a young boy" },
};

/** What the figure in the worn panel wears besides the item: plain, so only the item stands out. */
const OTHER_CLOTHES: Record<GarmentCategory, string> = {
  [GarmentCategory.Top]: "plain black straight trousers",
  [GarmentCategory.Outerwear]: "a plain white T-shirt under it and plain black straight trousers",
  [GarmentCategory.Bottom]:
    "a plain white fitted T-shirt, tucked in only if the item has a waist to show",
  [GarmentCategory.FullBody]: "nothing else",
};

/** The item as the prompt describes it: its color comes from the `colors` table. */
export interface PromptGarment extends Omit<CatalogGarment, "color"> {
  /** Null only for items created before colors existed: the photos decide. */
  color: { prompt: string; hex: string | null } | null;
}

/** The color sentence: a named shade to match, or "as in the photos" for multicolor items. */
function colorLine(color: PromptGarment["color"]): string {
  if (!color) return "";
  if (!color.hex) return ` It is ${color.prompt}: keep every color exactly as in the photos.`;
  return ` Its main color is ${color.prompt} (close to ${color.hex}): match this exact shade in every panel, whatever the lighting in the photos.`;
}

/**
 * Step 1: one clean reference sheet of the item — front, back and worn — so step 2 knows
 * exactly what it is, how it looks from both sides and how it fits on a body.
 */
export function catalogPrompt(views: CatalogView[], garment: PromptGarment): string {
  const type = GARMENT_TYPES[garment.garmentType];
  const material = GARMENT_MATERIALS[garment.material];
  const audience = AUDIENCE[garment.audience];
  const item = type.prompt;
  const roles = views.map((view, index) => `Image ${index + 1}: ${VIEW_ROLES[view]}.`).join(" ");

  return [
    `These photos show one ${audience.owner} ${item} for an online clothing catalog.` +
      (material ? ` Its fabric is ${material}.` : "") +
      colorLine(garment.color) +
      ` ${roles}`,
    `The item is ONLY this ${item}. People in the photos may wear other clothes (trousers, skirts, other layers): ignore them completely and never draw them as part of the item.`,
    "Create ONE photorealistic reference sheet: three panels side by side, each exactly one third of the image width, separated by clear plain white gaps; nothing (a sleeve, a shadow) crosses from one panel into the next. The same scale and lighting in each, on one plain pure white (#FFFFFF) background, with no text, labels or borders.",
    `1. Left: the ${item} from the front, in invisible-mannequin (ghost mannequin) style: it keeps its natural worn 3D shape, with no person, mannequin, hanger or hands visible.`,
    `2. Middle: the same ${item} from the back, in the same style.`,
    `3. Right: the same ${item} worn by ${audience.figure} in a relaxed standing pose, cropped below the chin (no face), to show how it fits and falls on a body; the figure wears ${OTHER_CLOTHES[type.category]}, and no jewelry, watch, bag, belt, hat or other accessory, even if the person in the photos wears one.`,
    "Keep exactly, in every panel: every color and shade, the fabric and its texture, prints and patterns (their scale and placement), logos, buttons, zippers, pockets, seams and stitching, collar, sleeve and hem length, and the fit.",
    "The photos' light may be warm, dim or colored: take the colors from the most neutral, evenly lit photo, never from a warm or dark one.",
    "Text on the garment: copy it only where the photos make every letter readable. A text too small or blurry to read becomes a small, soft, unreadable mark of the same size, color and place: never invent letters or words.",
    "Remove: the original people, backgrounds, other objects, watermarks and any text that is not on the garment.",
    "Use every photo for details hidden or unclear in the others. If no photo shows the back, draw a plain back that matches the front's color and fabric, without inventing prints or logos. Do not invent details, accessories or decorations that are not in the photos.",
    "Soft, even studio lighting with a faint natural shadow. Each panel shows its whole garment centered, with a small margin.",
  ].join("\n");
}
