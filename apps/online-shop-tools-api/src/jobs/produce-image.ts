import { AiUnavailableError } from "../ai/ai-limiter.service";
import { RESULT_IMAGE_TYPE } from "../ai/stand-in-image-ai";
import { isMissingObject, StorageService } from "../services/storage/storage.service";
import { JobOutcome } from "./row-jobs";

/**
 * The three steps of an image job, with what each failure means:
 * 1. download the inputs  — missing object: failed; storage down: deferred;
 * 2. generate the image   — AI unavailable: deferred; any other error: failed;
 * 3. upload the result    — storage down: deferred.
 * The upload key is fixed per row, so running a job twice writes the same object.
 */
export async function produceImage(
  storage: StorageService,
  job: { inputKeys: string[]; resultKey: string; generate: (inputs: Buffer[]) => Promise<Buffer> },
): Promise<JobOutcome> {
  let inputs: Buffer[];
  try {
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

  try {
    await storage.upload(job.resultKey, image, RESULT_IMAGE_TYPE);
  } catch {
    return { result: "deferred", reason: "storage unavailable" };
  }
  return { result: "succeeded", resultKey: job.resultKey };
}
