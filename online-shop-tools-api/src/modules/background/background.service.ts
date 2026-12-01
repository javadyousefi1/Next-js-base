import { randomUUID } from "node:crypto";

import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { pageWindow, paginated } from "../../common/helpers/paginated";
import { validateImage } from "../../common/helpers/validate-image";
import { Background, BackgroundName } from "../../entities/background.entity";
import { StorageService } from "../../services/storage/storage.service";
import { ListBackgroundsDto } from "./dto/background.dto";

@Injectable()
export class BackgroundService {
  private readonly logger = new Logger(BackgroundService.name);

  constructor(
    @InjectRepository(Background) private readonly backgrounds: Repository<Background>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  async create(name: BackgroundName, file?: { buffer: Buffer }) {
    const type = await validateImage(file?.buffer);
    if (!type) throw new BadRequestException("A valid JPEG, PNG or WebP image is required");

    const id = randomUUID();
    const imageKey = `backgrounds/${id}/image`;
    await this.storage.uploadAll([{ key: imageKey, buffer: file.buffer, type }]);
    try {
      return this.toResponse(
        await this.backgrounds.save(this.backgrounds.create({ id, name, imageKey })),
      );
    } catch (error) {
      // The insert may have committed before the error, so the image is kept.
      this.logger.warn(`Retaining uploaded image after uncertain save for background ${id}`);
      throw error;
    }
  }

  async list(query: ListBackgroundsDto) {
    const [rows, total] = await this.backgrounds.findAndCount({
      where: query.name ? { name: query.name } : {},
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow(query),
    });
    return paginated(
      rows.map((row) => this.toResponse(row)),
      total,
      query,
    );
  }

  async image(id: string) {
    const row = await this.backgrounds.findOne({
      where: { id },
      select: { id: true, imageKey: true },
    });
    if (!row) throw new NotFoundException("Background not found");
    return this.storage.download(row.imageKey);
  }

  private toResponse({ id, name, createdAt }: Background) {
    const imageUrl = `${this.config.getOrThrow<string>("publicBaseUrl")}/api/backgrounds/${id}/image`;
    return { id, name, createdAt, imageUrl };
  }
}
