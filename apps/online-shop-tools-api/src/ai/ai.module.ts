import { Module } from "@nestjs/common";

import { CacheModule } from "../services/cache/cache.module";
import { AiGateway } from "./ai-gateway.service";
import { AiLimiter } from "./ai-limiter.service";

/** Worker-side access to the AI image provider, with limits shared by all workers. */
@Module({
  imports: [CacheModule],
  providers: [AiLimiter, AiGateway],
  exports: [AiGateway],
})
export class AiModule {}
