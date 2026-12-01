import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiGateway } from "../../ai/ai-gateway.service";
import { produceImage } from "../../jobs/produce-image";
import { JobMessage } from "../../jobs/row-jobs";
import { StorageService } from "../../services/storage/storage.service";
import { generationJobs } from "./generation-job";

/** Step 2: sends the garment, model, pose and background to the AI and stores the picture. */
@Injectable()
export class GenerationProcessor {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
    private readonly ai: AiGateway,
  ) {}

  async process(message: JobMessage): Promise<void> {
    const generation = await generationJobs.load(this.db, message);
    if (!generation) return; // Already settled by another delivery.

    const { garmentKey, modelKeys, poseKey, backgroundKey } = generation.inputs;
    const outcome = await produceImage(this.storage, {
      inputKeys: [
        garmentKey,
        modelKeys.front,
        modelKeys.left,
        modelKeys.right,
        poseKey,
        backgroundKey,
      ],
      resultKey: `generations/${generation.id}/result.webp`,
      generate: ([garment, front, left, right, pose, background]) =>
        this.ai.generateLook(message, { garment, model: [front, left, right], pose, background }),
    });

    await generationJobs.settle(this.db, message, outcome);
  }
}
