import { CatalogAudience, CatalogView } from "../modules/catalog/catalog.types";

/**
 * Prompts sent to the image model. Change the text → bump the version: every
 * ai_calls row stores the version and the full prompt, so results stay comparable.
 */
export const CATALOG_PROMPT_VERSION = "catalog-v1";

const VIEW_ROLES: Record<CatalogView, string> = {
  [CatalogView.Front]: "the garment from the front",
  [CatalogView.Back]: "the garment from the back",
  [CatalogView.Worn]: "the garment worn by a person",
};

const AUDIENCE: Record<CatalogAudience, string> = {
  [CatalogAudience.Women]: "a women's",
  [CatalogAudience.Men]: "a men's",
  [CatalogAudience.Girls]: "a girls'",
  [CatalogAudience.Boys]: "a boys'",
};

/** Step 1: one clean front product photo of the garment, from the views in this order. */
export function catalogPrompt(views: CatalogView[], audience: CatalogAudience): string {
  const roles = views.map((view, index) => `Image ${index + 1}: ${VIEW_ROLES[view]}.`).join(" ");
  return [
    `These photos show ${AUDIENCE[audience]} garment for an online clothing catalog. ${roles}`,
    "Create ONE photorealistic product photo of exactly this garment, seen from the front, in invisible-mannequin (ghost mannequin) style: it keeps its natural worn 3D shape, with no person, mannequin, hanger or hands visible.",
    "Keep exactly: every color and shade, the fabric and its texture, prints and patterns (their scale and placement), logos and text printed on the garment, buttons, zippers, pockets, seams and stitching, collar, sleeve and hem length, and the number of pieces.",
    "Remove: the person, the background, other objects, watermarks and any text that is not on the garment.",
    "Use the other photos only for details that are hidden or unclear from the front. Do not invent details, accessories or decorations that are not in the photos.",
    "Background: plain pure white (#FFFFFF). Soft, even studio lighting with a faint natural shadow. The whole garment centered and fully inside the frame, with a small margin.",
  ].join("\n");
}
