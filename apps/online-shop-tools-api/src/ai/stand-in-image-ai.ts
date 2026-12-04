import sharp = require("sharp");

import { MAX_IMAGE_PIXELS } from "../common/helpers/validate-image";

/**
 * Sharp stand-ins for the AI image API, used until the real provider is connected.
 * They only arrange the input pictures, so a person can see which inputs were used.
 */

export const RESULT_IMAGE_TYPE = "image/webp";

/** Step 1 stand-in: the garment photos side by side, each 1024 px high. */
export async function prepareGarmentStandIn(photos: Buffer[], grayscale: boolean): Promise<Buffer> {
  const panels = await Promise.all(photos.map((photo) => fit(photo, 1024, 1024)));
  const width = panels.reduce((sum, panel) => sum + panel.width, 0);
  return render(width, 1024, "#ffffff", place(panels, 0), grayscale);
}

/** Step 2 stand-in: the model's front photo, the garment and the pose side by side on the background. */
export async function generateLookStandIn(
  inputs: { garment: Buffer; model: Buffer[]; pose: Buffer; background: Buffer },
  grayscale: boolean,
): Promise<Buffer> {
  const [width, height] = [1536, 1024];
  const background = await sharp(inputs.background, { limitInputPixels: MAX_IMAGE_PIXELS })
    .resize({ width, height, fit: "cover" })
    .png()
    .toBuffer();
  const panels = await Promise.all(
    [inputs.model[0], inputs.garment, inputs.pose].map((image) => fit(image, 480, 900)),
  );
  return render(
    width,
    height,
    "#ffffff",
    [{ input: background, left: 0, top: 0 }, ...place(panels, 32)],
    grayscale,
  );
}

/**
 * Step 2 stand-in, `base-edit` strategy: the base photo and the garment's images side by side
 * on the background.
 */
export async function editLookStandIn(
  inputs: { base: Buffer; garment: Buffer[]; background: Buffer },
  grayscale: boolean,
): Promise<Buffer> {
  const [width, height] = [1536, 1024];
  const background = await sharp(inputs.background, { limitInputPixels: MAX_IMAGE_PIXELS })
    .resize({ width, height, fit: "cover" })
    .png()
    .toBuffer();
  const panels = await Promise.all(
    [inputs.base, ...inputs.garment].map((image) => fit(image, 480, 900)),
  );
  return render(
    width,
    height,
    "#ffffff",
    [{ input: background, left: 0, top: 0 }, ...place(panels, 32)],
    grayscale,
  );
}

interface Panel {
  data: Buffer;
  width: number;
}

/** Corrects orientation and fits the image inside the box without enlarging it. */
async function fit(image: Buffer, width: number, height: number): Promise<Panel> {
  const { data, info } = await sharp(image, {
    failOn: "warning",
    limitInputPixels: MAX_IMAGE_PIXELS,
  })
    .rotate()
    .resize({ width, height, fit: "inside", withoutEnlargement: true })
    .png()
    .toBuffer({ resolveWithObject: true });
  return { data, width: info.width };
}

/** Lays panels left to right, `gap` px apart, starting `gap` px from the edges. */
function place(panels: Panel[], gap: number) {
  let left = gap;
  return panels.map(({ data, width }) => {
    const layer = { input: data, left, top: gap };
    left += width + gap;
    return layer;
  });
}

function render(
  width: number,
  height: number,
  background: string,
  layers: { input: Buffer; left: number; top: number }[],
  grayscale: boolean,
): Promise<Buffer> {
  const canvas = sharp({ create: { width, height, channels: 3, background } })
    .composite(layers)
    .webp({ quality: 85 });
  if (grayscale) canvas.grayscale();
  return canvas.toBuffer();
}
