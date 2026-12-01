import { DynamicModule, Module } from "@nestjs/common";

import { MessagingModule } from "../../messaging/messaging.module";
import { CacheModule } from "../../services/cache/cache.module";
import { HealthController } from "./health.controller";

@Module({})
export class HealthModule {
  /** With the worker in this process, health also reports the RabbitMQ connection. */
  static register({ withWorker }: { withWorker: boolean }): DynamicModule {
    return {
      module: HealthModule,
      imports: [CacheModule, ...(withWorker ? [MessagingModule] : [])],
      controllers: [HealthController],
    };
  }
}
