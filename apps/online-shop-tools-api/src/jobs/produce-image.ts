import { setTimeout as delay } from "node:timers/promises";

import { AiUnavailableError } from "../ai/ai-limiter.service";
import { RESULT_IMAGE_TYPE } from "../ai/stand-in-image-ai";
import { isMissingObject, StorageService } from "../services/storage/storage.service";
import { JobOutcome } from "./row-jobs";

/** A failed upload is retried in place after these waits (ms) before the job is deferred. Tests shorten them. */
export const uploadRetry = { delaysMs: [1000, 3000, 9000] };

/**
 * The steps of an image job, with what each failure means:
 * 0. result already stored — an earlier delivery uploaded it, then could not record it:
 *    succeeded without calling the AI again (a second call is paid again);
 * 1. download the inputs  — missing object: failed; storage down: deferred;
 * 2. generate the image   — AI unavailable: deferred; any other error: failed;
 * 3. upload the result    — retried in place (the image is paid for), then deferred.
 * The upload key is fixed per row, so running a job twice writes the same object.
 */
export async function produceImage(
  storage: Pick<StorageService, "exists" | "downloadBuffer" | "upload">,
  job: { inputKeys: string[]; resultKey: string; generate: (inputs: Buffer[]) => Promise<Buffer> },
): Promise<JobOutcome> {
  let inputs: Buffer[];
  try {
    if (await storage.exists(job.resultKey)) {
      return { result: "succeeded", resultKey: job.resultKey };
    }
    inputs = await Promise.all(job.inputKeys.map((key) => storage.downloadBuffer(key)));
  } catch (error) {
    return isMissingObject(error)
      ? { result: "failed", reason: "an input image is missing" }
      : { result: "deferred", reason: "storage unavailable" };
  }

  let image: Buffer;
  try {
    image = await job.generate(inputs);
  } catch (error) {
    const reason = error instanceof Error ? error.message : "image generation failed";
    return error instanceof AiUnavailableError
      ? { result: "deferred", reason }
      : { result: "failed", reason };
  }

  return (await uploadWithRetries(storage, job.resultKey, image))
    ? { result: "succeeded", resultKey: job.resultKey }
    : { result: "deferred", reason: "storage unavailable" };
}

/** Uploads, waiting and trying again after each of `uploadRetry.delaysMs`. False when every try failed. */
async function uploadWithRetries(
  storage: Pick<StorageService, "upload">,
  key: string,
  image: Buffer,
): Promise<boolean> {
  for (const wait of uploadRetry.delaysMs) {
    try {
      await storage.upload(key, image, RESULT_IMAGE_TYPE);
      return true;
    } catch {
      await delay(wait);
    }
  }
  return storage.upload(key, image, RESULT_IMAGE_TYPE).then(
    () => true,
    () => false,
  );
}
