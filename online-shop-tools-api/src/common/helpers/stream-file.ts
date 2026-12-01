import { StreamableFile } from "@nestjs/common";

import { StorageService } from "../../services/storage/storage.service";

type StoredFile = Awaited<ReturnType<StorageService["download"]>>;

/** Wraps a downloaded object as a response body with its content type and length. */
export function streamFile({ stream, type, size }: StoredFile): StreamableFile {
  return new StreamableFile(stream, { type, length: size });
}
