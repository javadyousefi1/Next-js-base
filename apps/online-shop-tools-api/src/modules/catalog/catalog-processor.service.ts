import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiGateway } from "../../ai/ai-gateway.service";
import { CatalogItem } from "../../entities/catalog-item.entity";
import { produceImage } from "../../jobs/produce-image";
import { JobMessage, JobOutcome } from "../../jobs/row-jobs";
import { StorageService } from "../../services/storage/storage.service";
import { catalogJobs } from "./catalog-job";
import { CATALOG_VIEWS } from "./catalog.types";

/** Step 1: sends a catalog item's photos to the AI and stores its reference sheet. */
@Injectable()
export class CatalogProcessor {
  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
    private readonly ai: AiGateway,
  ) {}

  async process(message: JobMessage): Promise<void> {
    const item = await catalogJobs.load(this.db, message, { images: true });
    if (!item) return; // Already settled by another delivery.
    await catalogJobs.settle(this.db, message, await this.prepare(message, item));
  }

  private prepare(message: JobMessage, item: CatalogItem): Promise<JobOutcome> | JobOutcome {
    const { audience, garmentType, material } = item;
    const photos = [...item.images].sort(
      (a, b) => CATALOG_VIEWS.indexOf(a.view) - CATALOG_VIEWS.indexOf(b.view),
    );
    if (!photos.length) return { result: "failed", reason: "the item has no photos" };
    // Only items created before garment types existed have none.
    if (!garmentType || !material) {
      return { result: "failed", reason: "the item has no garment type or material" };
    }

    return produceImage(this.storage, {
      inputKeys: photos.map(({ originalKey }) => originalKey),
      resultKey: `catalog/${item.id}/result.webp`,
      generate: (inputs) =>
        this.ai.prepareGarment(
          message,
          photos.map(({ view }, index) => ({ view, image: inputs[index] })),
          { audience, garmentType, material },
        ),
    });
  }
}
