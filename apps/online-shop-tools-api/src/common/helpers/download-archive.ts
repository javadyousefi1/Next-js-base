import { StreamableFile } from "@nestjs/common";

import { StorageService } from "../../services/storage/storage.service";
import { zipFiles, ZipEntry } from "./zip";

/** A stored object to put in an archive: its path there, without an extension. */
export interface ArchiveObject {
  name: string;
  key: string;
}

/** The file extension of an image, from its first bytes. */
function imageExtension(data: Buffer): string {
  if (data[0] === 0xff && data[1] === 0xd8) return "jpg";
  if (data.subarray(0, 4).toString("hex") === "89504e47") return "png";
  if (data.subarray(8, 12).toString("ascii") === "WEBP") return "webp";
  return "bin";
}

/**
 * Downloads the objects and serves them, plus any text files, as one zip attachment. An
 * object that is gone (a deleted model photo, …) is left out instead of failing the download.
 */
export async function downloadArchive(
  storage: StorageService,
  fileName: string,
  objects: ArchiveObject[],
  texts: { name: string; text: string }[] = [],
): Promise<StreamableFile> {
  const images = await Promise.all(
    objects.map(async ({ name, key }): Promise<ZipEntry | null> => {
      const data = await storage.downloadBuffer(key).catch(() => null);
      return data && { name: `${name}.${imageExtension(data)}`, data };
    }),
  );
  const zip = zipFiles([
    ...images.filter((entry): entry is ZipEntry => entry !== null),
    ...texts.map(({ name, text }) => ({ name, data: Buffer.from(text, "utf8") })),
  ]);
  return new StreamableFile(zip, {
    type: "application/zip",
    length: zip.length,
    disposition: `attachment; filename="${fileName}"`,
  });
}
