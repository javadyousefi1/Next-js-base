import { Controller, Get, HttpCode, Optional } from "@nestjs/common";
import { ApiOperation, ApiTags } from "@nestjs/swagger";
import { InjectDataSource } from "@nestjs/typeorm";
import { DataSource } from "typeorm";

import { RabbitMq } from "../../messaging/rabbitmq.service";
import { CacheService } from "../../services/cache/cache.service";
import { StorageService } from "../../services/storage/storage.service";

@ApiTags("health")
@Controller("health")
export class HealthController {
  constructor(
    @InjectDataSource() private dataSource: DataSource,
    private cacheService: CacheService,
    private storageService: StorageService,
    // Present only when this process also runs the worker (RUN_MODE=all).
    @Optional() private rabbit?: RabbitMq,
  ) {}

  @Get()
  @HttpCode(200)
  @ApiOperation({ summary: "Liveness + readiness check" })
  async check() {
    const [db, redis, storage] = await Promise.all([
      this.checkDb(),
      this.cacheService.ping(),
      this.storageService.ping(),
    ]);

    const queue = this.rabbit?.isConnected();
    const allUp = db && redis && storage && queue !== false;
    return {
      status: allUp ? "ok" : "degraded",
      checks: {
        database: db ? "up" : "down",
        redis: redis ? "up" : "down",
        storage: storage ? "up" : "down",
        ...(queue === undefined ? {} : { queue: queue ? "up" : "down" }),
      },
    };
  }

  private async checkDb(): Promise<boolean> {
    try {
      await this.dataSource.query("SELECT 1");
      return true;
    } catch {
      return false;
    }
  }
}
