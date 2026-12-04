import { BackgroundName } from "../entities/background.entity";
import { ModelGender } from "../entities/model.entity";
import { PoseName } from "../entities/pose.entity";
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
export const CATALOG_PROMPT_VERSION = "catalog-v5";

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
    `The words here only name the item: wherever they and the photos disagree (the neckline, the collar, the length, the fit), the photos are right.`,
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

// ── Step 2: the final picture ────────────────────────────────────────────────────────

/** Prompt version of step 2 (the final picture). Change the text → bump it. */
export const GENERATION_PROMPT_VERSION = "generation-v3";

/** A portrait fashion photo. */
export const GENERATION_SIZE = "1024x1536";

/** What the prompt knows about one final picture, besides the images themselves. */
export interface LookDescription {
  garment: PromptGarment;
  /** `panels`: front, back and worn as three images; `sheet`: the three in one image (older items). */
  garmentImages: "panels" | "sheet";
  model: { gender: ModelGender | null; hasHijab: boolean | null };
  pose: PoseName;
  background: BackgroundName;
}

const FRAMING: Record<PoseName, string> = {
  [PoseName.FullBody]:
    "a full-body shot: the whole person from the head to the shoes, both feet on the ground, with a little space above the head and below the feet",
  [PoseName.MidBody]: "a three-quarter shot: from the top of the head to the mid-thigh",
  [PoseName.UpperBody]: "a waist-up shot: from the top of the head to just below the waist",
  [PoseName.LowerBody]: "a lower-body shot: from the waist to the shoes",
};

const SETTING: Record<BackgroundName, string> = {
  [BackgroundName.Studio]:
    "a professional photo studio, lit with a soft, even key light and a gentle fill",
  [BackgroundName.Indoor]:
    "an indoor location, lit consistently with the room's own windows and lamps",
  [BackgroundName.Outdoor]:
    "an outdoor location, in natural daylight consistent with the sun and sky of the scene",
};

/** What the model wears besides the item: plain pieces that never compete with it. */
const LOOK_CLOTHES: Record<GarmentCategory, string> = {
  [GarmentCategory.Top]:
    "plain, well-fitting trousers or jeans in a neutral color that suits the item, and plain shoes",
  [GarmentCategory.Outerwear]:
    "a plain top under it, plain neutral trousers that suit the item, and plain shoes",
  [GarmentCategory.Bottom]:
    "a plain fitted top in a neutral color that suits the item (tucked in only if the item has a waist to show), and plain shoes",
  [GarmentCategory.FullBody]: "plain shoes that suit the item",
};

/** How the prompt names the model. */
function modelNoun({ gender }: LookDescription["model"]): string {
  if (gender === ModelGender.Female) return "a woman";
  if (gender === ModelGender.Male) return "a man";
  return "the model";
}

/**
 * Step 2: the model wearing the catalog item, in the pose, on the background — a photo
 * for the item's product page. The item must stay exactly as in step 1's reference and
 * the model exactly the person in her photos; the pose and background only lend their
 * body position and place.
 */
export function generationPrompt(look: LookDescription): string {
  const { garment, model } = look;
  const type = GARMENT_TYPES[garment.garmentType];
  const item = type.prompt;
  const material = GARMENT_MATERIALS[garment.material];
  const owner = AUDIENCE[garment.audience].owner;
  const hijab = model.gender === ModelGender.Female && model.hasHijab === true;

  const garmentCount = look.garmentImages === "panels" ? 3 : 1;
  const [modelFrom, pose, background] = [garmentCount + 1, garmentCount + 4, garmentCount + 5];
  const garmentRoles =
    look.garmentImages === "panels"
      ? `Image 1: the ${item} from the front. Image 2: the ${item} from the back. Image 3: the ${item} worn by a faceless figure, to show how it fits (ignore that figure).`
      : `Image 1: a reference sheet of the ${item}: its front, its back, and the ${item} worn by a faceless figure to show how it fits (ignore that figure).`;

  return [
    `A professional e-commerce fashion photo for an online clothing store: ${modelNoun(model)} wearing one ${owner} ${item}, for that ${item}'s product page.`,
    `The input images, in order. ${garmentRoles} Images ${modelFrom}–${modelFrom + 2}: the model, from the front, the left and the right: the person to photograph. Image ${pose}: the pose reference. Image ${background}: the background.`,

    `THE ITEM — the most important part: it is what the store sells. The model wears exactly this ${item}.` +
      (material ? ` Its fabric is ${material}.` : "") +
      colorLine(garment.color),
    `Keep every detail exactly as in its images: the color and shade, the fabric with its texture and sheen, prints and patterns (their scale, position and direction), logos and their position, buttons, zippers, pockets, seams, stitching and trims, the neckline and collar (their exact shape: a polo collar with a V placket stays exactly that, a round neck stays round), the sleeve and hem length, and the fit and silhouette (an oversized item stays oversized, a cropped one stays cropped). Do not redesign, simplify, recolor or add anything to it. The words in this prompt only name the item: wherever they and its images disagree, the images are right.`,
    "Text on the item is only as readable as in its images: never invent letters or words.",
    "It drapes, folds and stretches naturally with the pose and with gravity, with realistic creases where the body bends, and sits on the body as in the worn reference (shoulder seams on the shoulders, the hem at the same height).",
    "The whole item is visible: if the pose's framing would cut it off, widen the shot just enough to show all of it.",

    `THE MODEL. The person is exactly the model of images ${modelFrom}–${modelFrom + 2}: the same face and facial features, skin tone, eyebrows, hair (color, length, texture and style), body type and proportions — recognizably the same person. Do not beautify, slim, reshape, change the age or ethnicity, or add makeup that is not in the photos.`,
    ...(hijab
      ? [
          "She wears her headscarf (hijab) exactly as in her photos — the same color, fabric and way of tying — covering all her hair and her neck; no hair shows. It stays like this whatever the item's collar or hood.",
        ]
      : []),
    "Natural, realistic skin with visible texture (not plastic or airbrushed), realistic hands with five fingers each, a neutral expression.",
    `Besides the item the model wears ${LOOK_CLOTHES[type.category]}: nothing with logos, prints or strong colors that would compete with the item. No bag, hat, sunglasses, belt, watch or jewelry${hijab ? " (the headscarf stays)" : ""}: remove any earrings, necklace, ring or bracelet the model wears in her photos — they are not part of the person.`,

    `THE POSE. Copy the body pose of image ${pose} exactly, as if the model were traced over it, part by part: the head's tilt and turn and where the eyes look; the line of the shoulders; each arm — its angle, how far it hangs from the body, how the elbow bends; each hand and its fingers; the hips and where the weight rests; each leg and foot — which is in front, how far apart and how the knees and toes point; the body's angle to the camera. Do not straighten, relax, mirror or "improve" it, and do not fall back to a standard model pose: the pose reference wins.`,
    `Use ${FRAMING[look.pose]}. Take nothing else from image ${pose}: not that person's face, body shape, hair, clothes or background.`,

    `THE BACKGROUND. Place the model in the scene of image ${background}, ${SETTING[look.background]}. Keep the scene as it is: no new objects or people. The model truly stands in it: light from the same direction and of the same color temperature as the scene, realistic contact shadows on the ground, correct perspective, horizon and scale for a real person there. The background slightly softer than the model (a shallow depth of field, as with an 85 mm lens), the model and the item tack-sharp.`,

    "A real photograph, not an illustration or a 3D render: true-to-life colors without filters (the item's color unchanged by the scene's light), fine detail in the fabric. Exactly one person. A vertical photo with the model centered. No text, watermark, logo, frame or border added to the image.",
  ].join("\n");
}

// ── Step 2, `base-edit` strategy: change the clothes and the background of a base photo ──

/** Prompt version of the `base-edit` strategy. Change the text → bump it. */
export const BASE_EDIT_PROMPT_VERSION = "base-edit-v1";

/**
 * Step 2 with the `base-edit` strategy: image 1 is the model's base photo, already in the pose.
 * Only the clothes and the background change; the person, her pose and the framing stay. The
 * garment comes as its front and worn panels (or the whole sheet for older items), then the
 * background, so the images are 1, 2–3 (or 2) and the last.
 */
export function baseEditPrompt(look: LookDescription): string {
  const { garment, model } = look;
  const type = GARMENT_TYPES[garment.garmentType];
  const item = type.prompt;
  const material = GARMENT_MATERIALS[garment.material];
  const owner = AUDIENCE[garment.audience].owner;
  const hijab = model.gender === ModelGender.Female && model.hasHijab === true;
  const panels = look.garmentImages === "panels";
  const background = panels ? 4 : 3;
  const garmentRoles = panels
    ? `Image 2: the ${item} from the front. Image 3: the ${item} worn by a faceless figure, to show how it fits (ignore that figure).`
    : `Image 2: a reference sheet of the ${item}: its front, its back, and the ${item} worn by a faceless figure to show how it fits (ignore that figure).`;
  const garmentImages = panels ? "images 2–3" : "image 2";

  return [
    `TASK: edit image 1, a photo of ${modelNoun(model)}, into a professional e-commerce photo for an online clothing store: the same person, in the same pose, now wearing one ${owner} ${item}, in a new place.`,
    `The input images, in order. Image 1: the person, the authority for identity, body, pose, framing and camera angle. ${garmentRoles} Image ${background}: the new background.`,

    `KEEP FROM IMAGE 1, unchanged: the face and every facial feature, the skin tone, the hair (color, length, style)${hijab ? ", the headscarf (hijab) exactly as it is, covering all her hair and her neck" : ""}, the body's shape and proportions, the pose of the head, arms, hands, legs and feet, the camera angle and the framing (${FRAMING[look.pose]}). Do not beautify, slim, reshape or re-pose the person.`,

    `THE ITEM, from ${garmentImages}: replace what the person wears with exactly this ${item}.` +
      (material ? ` Its fabric is ${material}.` : "") +
      colorLine(garment.color),
    "Keep every detail of the item exactly: the color and shade, the fabric's texture and sheen, prints, embroidery, logos and text (their scale, position and direction), buttons (their number and place), zippers, pockets, seams and stitching, the neckline and collar (their exact shape), the sleeve and hem length, and the fit and silhouette. Do not redesign, simplify, recolor or invent anything. The words here only name the item: wherever they and its images disagree, the images are right. Text on the item is only as readable as in its images: never invent letters.",
    "It drapes and folds naturally on this body in this pose, with gravity, sitting as in the worn reference (shoulder seams on the shoulders, the hem at the same height). The whole item is visible.",
    `Besides the item, plain clothes in place of anything else the person wore: ${LOOK_CLOTHES[type.category]}, nothing with logos, prints or strong colors. No jewelry, watch, bag, hat, sunglasses or belt${hijab ? " (the headscarf stays)" : ""}.`,

    `THE BACKGROUND: replace image 1's background with the scene of image ${background}, ${SETTING[look.background]}; keep that scene as it is, with no new objects or people. Relight the person to match it: the same light direction and color temperature, realistic contact shadows on the ground, correct perspective and scale. The background slightly softer than the person; the person and the item tack-sharp.`,

    "A real photograph: true-to-life colors, natural skin with visible texture, realistic hands. Exactly one person. No text, watermark, logo, frame or border added.",
  ].join("\n");
}
