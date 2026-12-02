import { Injectable, Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

import { AiGateway } from "../../ai/ai-gateway.service";
import { CatalogItem } from "../../entities/catalog-item.entity";
import { produceImage, StoredImage } from "../../jobs/produce-image";
import { JobMessage, JobOutcome } from "../../jobs/row-jobs";
import { StorageService } from "../../services/storage/storage.service";
import { catalogJobs } from "./catalog-job";
import { panelKey, SHEET_PANELS, splitSheet } from "./catalog-sheet";
import { CATALOG_VIEWS } from "./catalog.types";

/** Step 1: sends a catalog item's photos to the AI and stores its reference sheet and panels. */
@Injectable()
export class CatalogProcessor {
  private readonly logger = new Logger(CatalogProcessor.name);

  constructor(
    private readonly db: DataSource,
    private readonly storage: StorageService,
    private readonly ai: AiGateway,
  ) {}

  async process(message: JobMessage): Promise<void> {
    const item = await catalogJobs.load(this.db, message, { images: true, colorDetails: true });
    if (!item) return; // Already settled by another delivery.
    await catalogJobs.settle(this.db, message, await this.prepare(message, item));
  }

  private prepare(message: JobMessage, item: CatalogItem): Promise<JobOutcome> | JobOutcome {
    const { audience, garmentType, material, colorDetails } = item;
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
          {
            audience,
            garmentType,
            material,
            color: colorDetails ? { prompt: colorDetails.prompt, hex: colorDetails.hex } : null,
          },
        ),
      derived: (sheet) => this.panels(item.id, sheet),
    });
  }

  /** The sheet cut into front, back and worn, each stored on its own. */
  private async panels(itemId: string, sheet: Buffer): Promise<StoredImage[]> {
    const { panels, method } = await splitSheet(sheet);
    if (method === "thirds") {
      this.logger.warn(`Catalog item ${itemId}: no clear gaps in the sheet, cut at exact thirds`);
    }
    return SHEET_PANELS.map((view) => ({ key: panelKey(itemId, view), image: panels[view] }));
  }
}
