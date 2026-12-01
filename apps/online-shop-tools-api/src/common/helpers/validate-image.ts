import sharp = require("sharp");

import { imageType } from "./image-type";

/** Largest accepted upload per file. */
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024;
/** Largest accepted image size, which also bounds decoding memory. */
export const MAX_IMAGE_PIXELS = 16_000_000;

/** Multer limits for an image upload route with `files` files and `fields` text fields. */
export function imageUploadLimits(files: number, fields: number) {
  return { limits: { fileSize: MAX_IMAGE_BYTES, files, fields, fieldSize: 1024 } };
}

/**
 * Returns the MIME type when the buffer is a single, fully decodable JPEG, PNG or
 * WebP image within the pixel limit, otherwise undefined.
 */
export async function validateImage(buffer?: Buffer): Promise<string | undefined> {
  const type = buffer && imageType(buffer);
  if (!type) return undefined;

  try {
    const image = sharp(buffer, { failOn: "warning", limitInputPixels: MAX_IMAGE_PIXELS });
    const metadata = await image.metadata();
    if (!metadata.width || !metadata.height || (metadata.pages ?? 1) > 1) return undefined;
    await image.raw().toBuffer();
    return type;
  } catch {
    return undefined;
  }
}
