import sharp = require("sharp");

import { MAX_IMAGE_PIXELS } from "../../common/helpers/validate-image";
import { CatalogView } from "./catalog.types";

/** The sheet's panels, left to right (the prompt asks for this order). */
export const SHEET_PANELS = [CatalogView.Front, CatalogView.Back, CatalogView.Worn] as const;

/** Where one panel of an item's sheet is stored. */
export function panelKey(itemId: string, view: CatalogView): string {
  return `catalog/${itemId}/panels/${view}.webp`;
}

/** Brighter than this (0–255) counts as the white background. */
const WHITE = 235;
/** A column is part of a gap when at most this share of its pixels is not white. */
const GAP_MAX_INK = 0.005;
/** Each cut is looked for within this share of the width around 1/3 and 2/3. */
const SEARCH_RADIUS = 0.12;

export interface SheetSplit {
  panels: Record<CatalogView, Buffer>;
  /** `gaps`: cut in the white gaps between panels; `thirds`: no clear gap, cut at exact thirds. */
  method: "gaps" | "thirds";
}

/**
 * Cuts the catalog sheet (front | back | worn, side by side on white) into its three
 * panels. The model does not always place them at exact thirds, so each cut goes in
 * the middle of the white gap nearest 1/3 and 2/3 of the width; if either has no gap,
 * both fall back to exact thirds.
 */
export async function splitSheet(sheet: Buffer): Promise<SheetSplit> {
  const image = sharp(sheet, { limitInputPixels: MAX_IMAGE_PIXELS });
  const { data, info } = await image
    .clone()
    .greyscale()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const { width, height } = info;

  const ink = inkPerColumn(data, width, height);
  const first = gapCenterNear(ink, width / 3, width);
  const second = gapCenterNear(ink, (2 * width) / 3, width);
  const found = first !== null && second !== null;
  const cuts = found ? [first, second] : [Math.round(width / 3), Math.round((2 * width) / 3)];

  const bounds = [0, ...cuts, width];
  const [front, back, worn] = await Promise.all(
    SHEET_PANELS.map((_, index) =>
      image
        .clone()
        .extract({ left: bounds[index], top: 0, width: bounds[index + 1] - bounds[index], height })
        .webp({ quality: 90 })
        .toBuffer(),
    ),
  );
  return { panels: { front, back, worn }, method: found ? "gaps" : "thirds" };
}

/** The share of non-white pixels in each column. */
function inkPerColumn(grey: Buffer, width: number, height: number): number[] {
  const counts = new Array<number>(width).fill(0);
  for (let y = 0; y < height; y++) {
    const row = y * width;
    for (let x = 0; x < width; x++) {
      if (grey[row + x] < WHITE) counts[x]++;
    }
  }
  return counts.map((count) => count / height);
}

/** The middle of the white gap (a run of empty columns) closest to `target`, or null. */
function gapCenterNear(ink: number[], target: number, width: number): number | null {
  const from = Math.max(1, Math.floor(target - SEARCH_RADIUS * width));
  const to = Math.min(width - 2, Math.ceil(target + SEARCH_RADIUS * width));
  let best: number | null = null;
  let x = from;
  while (x <= to) {
    if (ink[x] > GAP_MAX_INK) {
      x++;
      continue;
    }
    const start = x;
    while (x <= to && ink[x] <= GAP_MAX_INK) x++;
    const center = Math.round((start + x - 1) / 2);
    if (best === null || Math.abs(center - target) < Math.abs(best - target)) best = center;
  }
  return best;
}
