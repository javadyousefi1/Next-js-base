import { randomUUID } from "node:crypto";

import { BadRequestException, Logger, Injectable, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { IsNull, Repository } from "typeorm";

import { PaginationDto } from "../../common/dto/pagination.dto";
import { pageWindow, paginated } from "../../common/helpers/paginated";
import { validateImage } from "../../common/helpers/validate-image";
import { Model } from "../../entities/model.entity";
import { User, UserRole } from "../../entities/user.entity";
import { StorageObject, StorageService } from "../../services/storage/storage.service";
import { CreateModelDto } from "./dto/create-model.dto";
import { MODEL_ANGLES, ModelAngle, ModelUploads } from "./model-image";

@Injectable()
export class ModelService {
  private readonly logger = new Logger(ModelService.name);

  constructor(
    @InjectRepository(Model) private readonly models: Repository<Model>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  async create(user: User, { name, gender, hasHijab }: CreateModelDto, files: ModelUploads) {
    const id = randomUUID();
    const photos: (StorageObject & { angle: ModelAngle })[] = [];
    for (const angle of MODEL_ANGLES) {
      const buffer = files?.[angle]?.[0]?.buffer;
      const type = await validateImage(buffer);
      if (!type) {
        throw new BadRequestException(`A valid JPEG, PNG or WebP image is required for ${angle}`);
      }
      photos.push({ angle, buffer, type, key: `models/${id}/${angle}` });
    }

    await this.storage.uploadAll(photos);
    const keys = Object.fromEntries(photos.map(({ angle, key }) => [`${angle}Key`, key]));
    try {
      const model = await this.models.save(
        this.models.create({
          id,
          name,
          gender,
          hasHijab,
          // Admin models are shared with everyone; other models belong to their creator.
          creatorId: user.role === UserRole.ADMIN ? null : user.id,
          ...keys,
        }),
      );
      return this.toResponse(model);
    } catch (error) {
      // The insert may have committed before the error, so the images are kept.
      this.logger.warn(`Retaining uploaded images after uncertain save for model ${id}`);
      throw error;
    }
  }

  async list(userId: string, pagination: PaginationDto) {
    const [models, total] = await this.models.findAndCount({
      where: this.visibleTo(userId),
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(pagination),
    });
    return paginated(
      models.map((model) => this.toResponse(model)),
      total,
      pagination,
    );
  }

  async detail(userId: string, id: string) {
    const model = await this.models.findOneBy(this.visibleTo(userId, id));
    if (!model) throw new NotFoundException("Model not found");
    return this.toResponse(model);
  }

  async image(userId: string, id: string, angle: ModelAngle) {
    const key = `${angle}Key` as const;
    const model = await this.models.findOne({
      select: { id: true, [key]: true },
      where: this.visibleTo(userId, id),
    });
    if (!model) throw new NotFoundException("Model not found");
    return this.storage.download(model[key]);
  }

  /** Shared models plus the user's own, optionally narrowed to one ID. */
  private visibleTo(userId: string, id?: string) {
    const model = id ? { id } : {};
    return [
      { ...model, creatorId: IsNull() },
      { ...model, creatorId: userId },
    ];
  }

  private toResponse({ id, name, gender, hasHijab, creatorId, createdAt }: Model) {
    const path = `${this.config.getOrThrow<string>("publicBaseUrl")}/api/models/${id}/images`;
    return {
      id,
      name,
      gender,
      hasHijab,
      creatorId,
      createdAt,
      images: { front: `${path}/front`, left: `${path}/left`, right: `${path}/right` },
    };
  }
}
