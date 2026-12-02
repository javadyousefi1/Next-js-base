import { Module } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { CacheModule } from "../services/cache/cache.module";
import { AiCallLog } from "./ai-call-log.service";
import { AiGateway } from "./ai-gateway.service";
import { AiLimiter } from "./ai-limiter.service";
import { OpenAiImages } from "./openai-images.client";

/** Worker-side access to the AI image provider, with limits shared by all workers. */
@Module({
  imports: [CacheModule],
  providers: [
    AiLimiter,
    AiCallLog,
    AiGateway,
    {
      provide: OpenAiImages,
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const { openai } = config.getOrThrow<{
          openai: { apiKey?: string; baseUrl: string; organization?: string; project?: string };
        }>("ai");
        // Unused (never called) unless AI_PROVIDER=openai, which requires the key.
        return new OpenAiImages({ ...openai, apiKey: openai.apiKey ?? "" });
      },
    },
  ],
  exports: [AiGateway],
})
export class AiModule {}
