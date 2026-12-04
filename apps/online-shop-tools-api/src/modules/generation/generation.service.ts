import { randomUUID } from "node:crypto";

import { ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, IsNull, Repository } from "typeorm";

import { downloadArchive } from "../../common/helpers/download-archive";
import { pageWindow, paginated } from "../../common/helpers/paginated";
import { Background } from "../../entities/background.entity";
import { CatalogItem } from "../../entities/catalog-item.entity";
import { Generation, GenerationInputs } from "../../entities/generation.entity";
import { ModelPose } from "../../entities/model-pose.entity";
import { Model } from "../../entities/model.entity";
import { Pose } from "../../entities/pose.entity";
import { StorageService } from "../../services/storage/storage.service";
import { AiUsageService } from "../ai-usage/ai-usage.service";
import { panelKey, SHEET_PANELS } from "../catalog/catalog-sheet";
import { CatalogView } from "../catalog/catalog.types";
import { chargeCredits, readCreditSettings } from "../wallet/ledger";
import { AdminListGenerationsDto } from "./dto/admin-list-generations.dto";
import { CreateGenerationDto, TestGenerationDto } from "./dto/create-generation.dto";
import { ListGenerationsDto } from "./dto/list-generations.dto";
import { generationJobs } from "./generation-job";

@Injectable()
export class GenerationService {
  constructor(
    private readonly db: DataSource,
    @InjectRepository(Generation) private readonly generations: Repository<Generation>,
    @InjectRepository(CatalogItem) private readonly catalog: Repository<CatalogItem>,
    @InjectRepository(Model) private readonly models: Repository<Model>,
    @InjectRepository(Pose) private readonly poses: Repository<Pose>,
    @InjectRepository(Background) private readonly backgrounds: Repository<Background>,
    @InjectRepository(ModelPose) private readonly modelPoses: Repository<ModelPose>,
    private readonly storage: StorageService,
    private readonly aiUsage: AiUsageService,
  ) {}

  /**
   * Checks the seller's choices, copies their image keys, and in one transaction
   * charges the current generation cost and saves the request and its job. Not
   * enough credits: 402 and nothing is saved. The result arrives later through `detail`.
   * Sellers always get `full-generation`; only the admin's test picks a strategy.
   */
  async create(
    ownerId: string,
    dto: CreateGenerationDto | TestGenerationDto,
    { test = false }: { test?: boolean } = {},
  ) {
    const inputs = await this.collectInputs(ownerId, dto, test);

    const id = randomUUID();
    const { createdAt, cost } = await this.db.transaction(async (tx) => {
      const generationCost = test ? 0 : (await readCreditSettings(tx)).generationCost;
      if (!test) {
        await chargeCredits(tx, ownerId, generationCost, generationJobs.referenceType, id);
      }
      const { generatedMaps } = await tx.insert(Generation, {
        id,
        ownerId,
        ...dto,
        inputs,
        creditsCharged: generationCost,
      });
      await generationJobs.enqueue(tx, { id, attempt: 1 });
      return { createdAt: generatedMaps[0].createdAt as Date, cost: generationCost };
    });
    return this.toResponse({
      id,
      ...dto,
      status: "queued",
      resultKey: null,
      failureReason: null,
      strategy: "strategy" in dto && dto.strategy ? dto.strategy : "full-generation",
      creditsCharged: cost,
      createdAt,
    } as Generation);
  }

  async list(ownerId: string, query: ListGenerationsDto) {
    const [rows, total] = await this.generations.findAndCount({
      where: { ownerId, ...(query.catalogId ? { catalogId: query.catalogId } : {}) },
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(query),
    });
    return paginated(await Promise.all(rows.map((row) => this.toResponse(row))), total, query);
  }

  async detail(ownerId: string, id: string) {
    const generation = await this.generations.findOneBy({ id, ownerId });
    if (!generation) throw new NotFoundException("Generation not found");
    return this.toResponse(generation);
  }

  /** Every seller's generations, for the admin: optionally by status or seller. */
  async adminList({ status, ownerId, ...pagination }: AdminListGenerationsDto) {
    const [rows, total] = await this.generations.findAndCount({
      where: { ...(status ? { status } : {}), ...(ownerId ? { ownerId } : {}) },
      relations: { owner: true },
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(pagination),
    });
    const data = await Promise.all(
      rows.map(async (row) => ({
        ...(await this.toResponse(row)),
        ownerId: row.ownerId,
        ownerPhone: row.owner?.phone ?? null,
      })),
    );
    return paginated(data, total, pagination);
  }

  /** One generation of any seller, for the admin (e.g. to follow a test), with its AI totals. */
  async adminDetail(id: string) {
    const row = await this.generations.findOne({ where: { id }, relations: { owner: true } });
    if (!row) throw new NotFoundException("Generation not found");
    const totals = (await this.aiUsage.totalsFor(generationJobs.referenceType, [id])).get(id);
    return {
      ...(await this.toResponse(row)),
      ownerId: row.ownerId,
      ownerPhone: row.owner?.phone ?? null,
      aiCalls: totals?.calls ?? 0,
      aiCostUsd: totals?.costUsd ?? 0,
      aiDurationMs: totals?.durationMs ?? 0,
    };
  }

  /**
   * Everything the generation used and made, in one zip: the catalog sheet and panels, the
   * model's photos, the pose, the background, the picture and the prompt.
   */
  async adminArchive(id: string) {
    const row = await this.generations.findOneBy({ id });
    if (!row) throw new NotFoundException("Generation not found");
    const { garmentKey, garmentPanelKeys, modelKeys, poseKey, backgroundKey, modelPoseKey } =
      row.inputs;
    const prompt = await this.aiUsage.latestPromptText(generationJobs.referenceType, id);
    return downloadArchive(
      this.storage,
      `generation-${id}.zip`,
      [
        ...(row.resultKey ? [{ name: "result", key: row.resultKey }] : []),
        { name: "catalog/catalog-sheet", key: garmentKey },
        ...Object.entries(garmentPanelKeys ?? {}).map(([view, key]) => ({
          name: `catalog/panels/${view}`,
          key,
        })),
        { name: "model/front", key: modelKeys.front },
        { name: "model/left", key: modelKeys.left },
        { name: "model/right", key: modelKeys.right },
        { name: "pose", key: poseKey },
        ...(modelPoseKey ? [{ name: "model-pose", key: modelPoseKey }] : []),
        { name: "background", key: backgroundKey },
      ],
      prompt ? [{ name: "prompt.txt", text: prompt }] : [],
    );
  }

  /**
   * Each choice must exist and be usable by this seller; returns their image keys. An
   * admin's test may use any seller's catalog item and any model. `base-edit` also needs the
   * model's base photo in the pose (one the admin uploaded): 409 without it.
   */
  private async collectInputs(
    ownerId: string,
    dto: CreateGenerationDto | TestGenerationDto,
    anyOwner: boolean,
  ): Promise<GenerationInputs> {
    const [item, model, pose, background] = await Promise.all([
      this.catalog.findOneBy(anyOwner ? { id: dto.catalogId } : { id: dto.catalogId, ownerId }),
      this.models.findOne({
        select: { id: true, frontKey: true, leftKey: true, rightKey: true },
        // Shared models, or the seller's own.
        where: anyOwner
          ? { id: dto.modelId }
          : [
              { id: dto.modelId, creatorId: IsNull() },
              { id: dto.modelId, creatorId: ownerId },
            ],
      }),
      this.poses.findOne({ select: { id: true, imageKey: true }, where: { id: dto.poseId } }),
      this.backgrounds.findOne({
        select: { id: true, imageKey: true },
        where: { id: dto.backgroundId },
      }),
    ]);
    if (!item) throw new NotFoundException("Catalog item not found");
    if (!model) throw new NotFoundException("Model not found");
    if (!pose) throw new NotFoundException("Pose not found");
    if (!background) throw new NotFoundException("Background not found");
    if (item.status !== "completed" || !item.resultKey) {
      throw new ConflictException("The catalog item is not ready yet");
    }

    let modelPoseKey: string | undefined;
    if ("strategy" in dto && dto.strategy === "base-edit") {
      const modelPose = await this.modelPoses.findOne({
        select: { id: true, imageKey: true },
        where: { modelId: model.id, poseId: pose.id },
      });
      if (!modelPose) {
        throw new ConflictException("This model has no base photo in this pose yet");
      }
      modelPoseKey = modelPose.imageKey;
    }

    const hasPanels = await this.storage.exists(panelKey(item.id, SHEET_PANELS[0]));
    return {
      garmentKey: item.resultKey,
      ...(hasPanels && {
        garmentPanelKeys: {
          front: panelKey(item.id, CatalogView.Front),
          back: panelKey(item.id, CatalogView.Back),
          worn: panelKey(item.id, CatalogView.Worn),
        },
      }),
      modelKeys: { front: model.frontKey, left: model.leftKey, right: model.rightKey },
      poseKey: pose.imageKey,
      backgroundKey: background.imageKey,
      ...(modelPoseKey && { modelPoseKey }),
    };
  }

  /** The result is served only through a signed link, valid for 5 minutes. */
  private async toResponse(generation: Generation) {
    const { id, catalogId, modelId, poseId, backgroundId, status, resultKey, strategy } =
      generation;
    const { failureReason, creditsCharged, createdAt } = generation;
    const resultUrl =
      status === "completed" && resultKey ? await this.storage.signedImageUrl(resultKey) : null;
    return {
      id,
      catalogId,
      modelId,
      poseId,
      backgroundId,
      strategy,
      status,
      resultUrl,
      failureReason,
      creditsCharged,
      createdAt,
    };
  }
}
