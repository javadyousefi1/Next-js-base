import { Injectable } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiGateway } from "../../ai/ai-gateway.service";
import { produceImage } from "../../jobs/produce-image";
import { JobMessage } from "../../jobs/row-jobs";
import { StorageService } from "../../services/storage/storage.service";
import { catalogJobs } from "./catalog-job";
import { CATALOG_VIEWS } from "./catalog.types";

/** Step 1: sends a catalog item's photos to the AI and stores the prepared garment image. */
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

    const photos = [...item.images].sort(
      (a, b) => CATALOG_VIEWS.indexOf(a.view) - CATALOG_VIEWS.indexOf(b.view),
    );
    const outcome = photos.length
      ? await produceImage(this.storage, {
          inputKeys: photos.map(({ originalKey }) => originalKey),
          resultKey: `catalog/${item.id}/result.webp`,
          generate: (inputs) =>
            this.ai.prepareGarment(
              message,
              photos.map(({ view }, index) => ({ view, image: inputs[index] })),
              item.audience,
            ),
        })
      : ({ result: "failed", reason: "the item has no photos" } as const);

    await catalogJobs.settle(this.db, message, outcome);
  }
}
