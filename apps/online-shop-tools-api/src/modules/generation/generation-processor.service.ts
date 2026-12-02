import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiGateway } from "../../ai/ai-gateway.service";
import { LookDescription } from "../../ai/prompts";
import { Generation } from "../../entities/generation.entity";
import { produceImage } from "../../jobs/produce-image";
import { JobMessage, JobOutcome } from "../../jobs/row-jobs";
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
    const generation = await generationJobs.load(this.db, message, {
      catalog: { colorDetails: true },
      model: true,
      pose: true,
      background: true,
    });
    if (!generation) return; // Already settled by another delivery.
    await generationJobs.settle(this.db, message, await this.prepare(message, generation));
  }

  private prepare(message: JobMessage, generation: Generation): Promise<JobOutcome> | JobOutcome {
    const { catalog, model, pose, background } = generation;
    const { garmentKey, garmentPanelKeys, modelKeys, poseKey, backgroundKey } = generation.inputs;
    // Only items created before garment types existed have none.
    if (!catalog?.garmentType || !catalog.material) {
      return { result: "failed", reason: "the catalog item has no garment type or material" };
    }
    if (!model || !pose || !background) {
      return { result: "failed", reason: "a model, pose or background is missing" };
    }
    const garmentKeys = garmentPanelKeys
      ? [garmentPanelKeys.front, garmentPanelKeys.back, garmentPanelKeys.worn]
      : [garmentKey];
    const look: LookDescription = {
      garment: {
        audience: catalog.audience,
        garmentType: catalog.garmentType,
        material: catalog.material,
        color: catalog.colorDetails
          ? { prompt: catalog.colorDetails.prompt, hex: catalog.colorDetails.hex }
          : null,
      },
      garmentImages: garmentPanelKeys ? "panels" : "sheet",
      model: { gender: model.gender, hasHijab: model.hasHijab },
      pose: pose.name,
      background: background.name,
    };

    return produceImage(this.storage, {
      inputKeys: [
        ...garmentKeys,
        modelKeys.front,
        modelKeys.left,
        modelKeys.right,
        poseKey,
        backgroundKey,
      ],
      resultKey: `generations/${generation.id}/result.webp`,
      generate: (inputs) => {
        const garment = inputs.slice(0, garmentKeys.length);
        const [front, left, right, poseImage, backgroundImage] = inputs.slice(garmentKeys.length);
        return this.ai.generateLook(
          message,
          { garment, model: [front, left, right], pose: poseImage, background: backgroundImage },
          look,
        );
      },
    });
  }
}
