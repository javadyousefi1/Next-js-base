import { randomUUID } from "node:crypto";

import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, Repository } from "typeorm";

import { PaginationDto } from "../../common/dto/pagination.dto";
import { downloadArchive } from "../../common/helpers/download-archive";
import { pageWindow, paginated } from "../../common/helpers/paginated";
import { validateImage } from "../../common/helpers/validate-image";
import { CatalogImage } from "../../entities/catalog-image.entity";
import { CatalogItem } from "../../entities/catalog-item.entity";
import { Color } from "../../entities/color.entity";
import { StorageObject, StorageService } from "../../services/storage/storage.service";
import { AiUsageService } from "../ai-usage/ai-usage.service";
import { activeColor, toColorResponse } from "../color/color.service";
import {
  chargeCredits,
  InsufficientCreditsException,
  readBalance,
  readCreditSettings,
} from "../wallet/ledger";
import { catalogJobs } from "./catalog-job";
import { panelKey, SHEET_PANELS } from "./catalog-sheet";
import { CATALOG_VIEWS, CatalogUploads, CatalogView } from "./catalog.types";
import { AdminListCatalogDto } from "./dto/admin-list-catalog.dto";
import { CatalogGarment, garmentCategory } from "./garment";

/** A validated upload, ready to store: its future row ID, view and storage key. */
type PreparedOriginal = StorageObject & { id: string; view: CatalogView };

@Injectable()
export class CatalogService {
  private readonly logger = new Logger(CatalogService.name);

  constructor(
    private readonly db: DataSource,
    @InjectRepository(CatalogItem) private readonly items: Repository<CatalogItem>,
    private readonly storage: StorageService,
    private readonly aiUsage: AiUsageService,
  ) {}

  /**
   * `free` (the admin's test from the panel): no balance check and no charge; the item is
   * otherwise a normal one, processed and recorded in ai_calls like any other.
   *
   * 1. Validate the uploaded views and check the balance. 2. Store the originals
   * (all or none). 3. In one transaction, charge the current catalog cost and save
   * the item, its originals and one generation job.
   */
  async create(
    ownerId: string,
    { audience, garmentType, material, color }: CatalogGarment,
    files: CatalogUploads,
    { free = false }: { free?: boolean } = {},
  ) {
    const id = randomUUID();
    const colorDetails = await activeColor(this.db.getRepository(Color), color);
    const originals = await this.prepareUploads(id, files);
    if (!free) await this.assertAffordable(ownerId);
    await this.storage.uploadAll(originals);

    try {
      const item = await this.db.transaction(async (tx) => {
        const catalogCost = free ? 0 : (await readCreditSettings(tx)).catalogCost;
        if (!free) await chargeCredits(tx, ownerId, catalogCost, catalogJobs.referenceType, id);
        const { generatedMaps } = await tx.insert(CatalogItem, {
          id,
          ownerId,
          audience,
          garmentType,
          material,
          color,
          creditsCharged: catalogCost,
        });
        const images = originals.map(({ id: imageId, view, key }) =>
          tx.create(CatalogImage, { id: imageId, catalogId: id, view, originalKey: key }),
        );
        await tx.insert(CatalogImage, images);
        await catalogJobs.enqueue(tx, { id, attempt: 1 });
        return tx.create(CatalogItem, {
          id,
          audience,
          garmentType,
          material,
          color,
          colorDetails,
          status: "queued",
          resultKey: null,
          failureReason: null,
          creditsCharged: catalogCost,
          createdAt: generatedMaps[0].createdAt as Date,
          images,
        });
      });
      return this.toResponse(item);
    } catch (error) {
      if (error instanceof InsufficientCreditsException) {
        // Rolled back for sure (the balance dropped since the check): nothing uses the originals.
        await Promise.allSettled(originals.map(({ key }) => this.storage.delete(key)));
        throw error;
      }
      // Otherwise the transaction may have committed before the error, so the originals are kept.
      this.logger.warn(`Retaining original files after uncertain catalog save for ${id}`);
      throw error;
    }
  }

  async list(ownerId: string, pagination: PaginationDto) {
    const [items, total] = await this.items.findAndCount({
      where: { ownerId },
      relations: { images: true, colorDetails: true },
      // Ordering by an image column here would make TypeORM page over item-image pairs.
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(pagination),
    });
    const data = await Promise.all(items.map((item) => this.toResponse(item)));
    return paginated(data, total, pagination);
  }

  async detail(ownerId: string, id: string) {
    const item = await this.items.findOne({
      where: { id, ownerId },
      relations: { images: true, colorDetails: true },
    });
    if (!item) throw new NotFoundException("Catalog item not found");
    return { ...(await this.toResponse(item)), panels: await this.panelUrls(item) };
  }

  /** Every seller's catalog items, for the admin: optionally by status or seller. */
  async adminList({ status, ownerId, ...pagination }: AdminListCatalogDto) {
    const [items, total] = await this.items.findAndCount({
      where: { ...(status ? { status } : {}), ...(ownerId ? { ownerId } : {}) },
      relations: { images: true, owner: true, colorDetails: true },
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(pagination),
    });
    return paginated(await this.toAdminResponses(items), total, pagination);
  }

  /** One item of any seller, for the admin (e.g. to follow a test from the panel). */
  async adminDetail(id: string) {
    const item = await this.items.findOne({
      where: { id },
      relations: { images: true, owner: true, colorDetails: true },
    });
    if (!item) throw new NotFoundException("Catalog item not found");
    const [response] = await this.toAdminResponses([item]);
    return { ...response, panels: await this.panelUrls(item) };
  }

  /** Everything the item used and made, in one zip: its photos, sheet, panels and prompt. */
  async adminArchive(id: string) {
    const item = await this.items.findOne({ where: { id }, relations: { images: true } });
    if (!item) throw new NotFoundException("Catalog item not found");
    const prompt = await this.aiUsage.latestPromptText(catalogJobs.referenceType, id);
    return downloadArchive(
      this.storage,
      `catalog-${id}.zip`,
      [
        ...item.images.map(({ view, originalKey }) => ({
          name: `photos/${view}`,
          key: originalKey,
        })),
        ...(item.resultKey ? [{ name: "catalog-sheet", key: item.resultKey }] : []),
        ...SHEET_PANELS.map((view) => ({ name: `panels/${view}`, key: panelKey(id, view) })),
      ],
      prompt ? [{ name: "prompt.txt", text: prompt }] : [],
    );
  }

  /** The seller's view plus the owner and the item's AI totals. */
  private async toAdminResponses(items: CatalogItem[]) {
    const ai = await this.aiUsage.totalsFor(
      catalogJobs.referenceType,
      items.map(({ id }) => id),
    );
    return Promise.all(
      items.map(async (item) => {
        const totals = ai.get(item.id);
        return {
          ...(await this.toResponse(item)),
          ownerId: item.ownerId,
          ownerPhone: item.owner?.phone ?? null,
          // Every AI call for this item (details: GET /admin/ai-calls?referenceId=).
          aiCalls: totals?.calls ?? 0,
          aiCostUsd: totals?.costUsd ?? 0,
          aiDurationMs: totals?.durationMs ?? 0,
        };
      }),
    );
  }

  /** Rejects early, before anything is uploaded, when the balance cannot pay. */
  private async assertAffordable(ownerId: string): Promise<void> {
    const [{ catalogCost }, balance] = await Promise.all([
      readCreditSettings(this.db.manager),
      readBalance(this.db.manager, ownerId),
    ]);
    if (balance < catalogCost) throw new InsufficientCreditsException(balance, catalogCost);
  }

  /**
   * Checks each uploaded view and gives it a row ID and a storage key. Rejects the
   * whole request if any photo is not a valid image or none was sent. Nothing is
   * stored yet.
   */
  private async prepareUploads(
    catalogId: string,
    files: CatalogUploads,
  ): Promise<PreparedOriginal[]> {
    const originals: PreparedOriginal[] = [];
    for (const view of CATALOG_VIEWS) {
      const buffer = files?.[view]?.[0]?.buffer;
      if (!buffer) continue;
      const type = await validateImage(buffer);
      if (!type) throw new BadRequestException(`Invalid image for ${view}`);
      originals.push({
        id: randomUUID(),
        view,
        buffer,
        type,
        key: `catalog/${catalogId}/${view}/original`,
      });
    }
    if (!originals.length) throw new BadRequestException("At least one image is required");
    return originals;
  }

  /**
   * The completed sheet's panels (front, back, worn), each on its own. Null while the
   * item is not completed, and for items made before sheets were cut into panels.
   * Only the detail endpoints ask: it costs a storage lookup.
   */
  private async panelUrls(item: CatalogItem): Promise<Record<CatalogView, string> | null> {
    if (
      item.status !== "completed" ||
      !(await this.storage.exists(panelKey(item.id, SHEET_PANELS[0])))
    ) {
      return null;
    }
    const [front, back, worn] = await Promise.all(
      SHEET_PANELS.map((view) => this.storage.signedImageUrl(panelKey(item.id, view))),
    );
    return { front, back, worn };
  }

  /**
   * Images are served only through these signed MinIO links: issued after the
   * ownership check, valid for 5 minutes. Fetch the item again for fresh links.
   */
  private async toResponse(item: CatalogItem) {
    const { id, audience, garmentType, material, colorDetails, status, resultKey, failureReason } =
      item;
    const { creditsCharged, createdAt, images } = item;
    const sorted = [...images].sort(
      (a, b) => CATALOG_VIEWS.indexOf(a.view) - CATALOG_VIEWS.indexOf(b.view),
    );
    const [resultUrl, originals] = await Promise.all([
      status === "completed" && resultKey ? this.storage.signedImageUrl(resultKey) : null,
      Promise.all(
        sorted.map(async ({ view, originalKey }) => ({
          view,
          originalUrl: await this.storage.signedImageUrl(originalKey),
        })),
      ),
    ]);
    return {
      id,
      audience,
      garmentType,
      garmentCategory: garmentType ? garmentCategory(garmentType) : null,
      material,
      color: colorDetails ? toColorResponse(colorDetails) : null,
      status,
      resultUrl,
      failureReason,
      creditsCharged,
      createdAt,
      images: originals,
    };
  }
}
