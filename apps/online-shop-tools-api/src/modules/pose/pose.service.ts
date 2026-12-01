import { randomUUID } from "node:crypto";

import { BadRequestException, Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";

import { pageWindow, paginated } from "../../common/helpers/paginated";
import { validateImage } from "../../common/helpers/validate-image";
import { Pose, PoseName } from "../../entities/pose.entity";
import { StorageService } from "../../services/storage/storage.service";
import { ListPosesDto } from "./dto/pose.dto";

@Injectable()
export class PoseService {
  private readonly logger = new Logger(PoseService.name);

  constructor(
    @InjectRepository(Pose) private readonly poses: Repository<Pose>,
    private readonly storage: StorageService,
    private readonly config: ConfigService,
  ) {}

  async create(name: PoseName, file?: { buffer: Buffer }) {
    const type = await validateImage(file?.buffer);
    if (!type) throw new BadRequestException("A valid JPEG, PNG or WebP image is required");

    const id = randomUUID();
    const imageKey = `poses/${id}/image`;
    await this.storage.uploadAll([{ key: imageKey, buffer: file.buffer, type }]);
    try {
      return this.toResponse(await this.poses.save(this.poses.create({ id, name, imageKey })));
    } catch (error) {
      // The insert may have committed before the error, so the image is kept.
      this.logger.warn(`Retaining uploaded image after uncertain save for pose ${id}`);
      throw error;
    }
  }

  async list(query: ListPosesDto) {
    const [rows, total] = await this.poses.findAndCount({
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
    const row = await this.poses.findOne({ where: { id }, select: { id: true, imageKey: true } });
    if (!row) throw new NotFoundException("Pose not found");
    return this.storage.download(row.imageKey);
  }

  private toResponse({ id, name, createdAt }: Pose) {
    const imageUrl = `${this.config.getOrThrow<string>("publicBaseUrl")}/api/poses/${id}/image`;
    return { id, name, createdAt, imageUrl };
  }
}
