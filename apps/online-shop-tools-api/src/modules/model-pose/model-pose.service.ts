import { randomUUID } from "node:crypto";

import {
  BadRequestException,
  ConflictException,
  Injectable,
  Logger,
  NotFoundException,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import sharp = require("sharp");
import { Repository } from "typeorm";

import { pageWindow, paginated } from "../../common/helpers/paginated";
import { MAX_IMAGE_PIXELS, validateImage } from "../../common/helpers/validate-image";
import { ModelPose } from "../../entities/model-pose.entity";
import { Model } from "../../entities/model.entity";
import { Pose } from "../../entities/pose.entity";
import { StorageService } from "../../services/storage/storage.service";
import { UploadModelPoseDto, ListModelPosesDto } from "./dto/model-pose.dto";

/** PostgreSQL's unique_violation. */
const UNIQUE_VIOLATION = "23505";

/**
 * A model's base photo in each pose, managed by the admin. A replaced photo gets a new storage
 * key and the old object is kept, like a deleted row's: generations made with it still point
 * at it (their inputs are copied at request time).
 */
@Injectable()
export class ModelPoseService {
  private readonly logger = new Logger(ModelPoseService.name);

  constructor(
    @InjectRepository(ModelPose) private readonly modelPoses: Repository<ModelPose>,
    @InjectRepository(Model) private readonly models: Repository<Model>,
    @InjectRepository(Pose) private readonly poses: Repository<Pose>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  /**
   * Uploads the base photo of a model in a pose: a new row, or a new photo for the pair's
   * existing row (there is only ever one per pair).
   */
  async upload({ modelId, poseId }: UploadModelPoseDto, file?: { buffer: Buffer }) {
    const type = await validateBasePhoto(file?.buffer);
    const [model, pose, existing] = await Promise.all([
      this.models.findOne({ select: { id: true }, where: { id: modelId } }),
      this.poses.findOne({ select: { id: true }, where: { id: poseId } }),
      this.modelPoses.findOne({ select: { id: true }, where: { modelId, poseId } }),
    ]);
    if (!model) throw new NotFoundException("Model not found");
    if (!pose) throw new NotFoundException("Pose not found");

    const id = existing?.id ?? randomUUID();
    const imageKey = imageKeyFor(id);
    await this.storage.uploadAll([{ key: imageKey, buffer: file.buffer, type }]);
    if (existing) {
      await this.modelPoses.update(id, { imageKey });
      return this.detail(id);
    }
    try {
      await this.modelPoses.insert({ id, modelId, poseId, imageKey });
    } catch (error) {
      // Lost a race with another first upload of the same pair: upload again to replace it.
      if ((error as { code?: string }).code === UNIQUE_VIOLATION) {
        throw new ConflictException("Another photo for this model and pose was just saved");
      }
      this.logger.warn(`Retaining uploaded image after uncertain save for model pose ${id}`);
      throw error;
    }
    return this.detail(id);
  }

  /** Deletes the row only: older generations may still use its photo. */
  async remove(id: string) {
    const { affected } = await this.modelPoses.delete(id);
    if (!affected) throw notFound();
  }

  async list({ modelId, poseId, ...pagination }: ListModelPosesDto) {
    const [rows, total] = await this.modelPoses.findAndCount({
      where: { ...(modelId ? { modelId } : {}), ...(poseId ? { poseId } : {}) },
      relations: { model: true, pose: true },
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(pagination),
    });
    return paginated(
      rows.map((row) => this.toResponse(row)),
      total,
      pagination,
    );
  }

  async detail(id: string) {
    const row = await this.modelPoses.findOne({
      where: { id },
      relations: { model: true, pose: true },
    });
    if (!row) throw notFound();
    return this.toResponse(row);
  }

  async image(id: string) {
    const row = await this.modelPoses.findOne({
      select: { id: true, imageKey: true },
      where: { id },
    });
    if (!row) throw notFound();
    return this.storage.download(row.imageKey);
  }

  private toResponse({ id, modelId, poseId, model, pose, createdAt, updatedAt }: ModelPose) {
    const base = this.config.getOrThrow<string>("publicBaseUrl");
    return {
      id,
      modelId,
      modelName: model?.name ?? null,
      poseId,
      poseName: pose?.name ?? null,
      imageUrl: `${base}/admin/model-poses/${id}/image`,
      createdAt,
      updatedAt,
    };
  }
}

/**
 * A base photo is a decodable JPEG, PNG or WebP in portrait (taller than wide): the final
 * picture is 2:3 portrait and is drawn over it.
 */
async function validateBasePhoto(buffer?: Buffer): Promise<string> {
  const type = await validateImage(buffer);
  if (!type) throw new BadRequestException("A valid JPEG, PNG or WebP image is required");
  const meta = await sharp(buffer, { limitInputPixels: MAX_IMAGE_PIXELS }).metadata();
  // EXIF orientations 5–8 turn the photo a quarter: its upright width is the stored height.
  const turned = (meta.orientation ?? 1) >= 5;
  const [width, height] = turned ? [meta.height, meta.width] : [meta.width, meta.height];
  if (!width || !height || height <= width) {
    throw new BadRequestException("The base photo must be portrait (taller than wide)");
  }
  return type;
}

function imageKeyFor(id: string): string {
  return `model-poses/${id}/${randomUUID()}`;
}

const notFound = () => new NotFoundException("Model pose not found");
