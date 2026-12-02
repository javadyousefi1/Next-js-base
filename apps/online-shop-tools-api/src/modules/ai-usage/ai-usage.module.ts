import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { AiCall } from "../../entities/ai-call.entity";
import { AdminAiUsageController } from "./admin-ai-usage.controller";
import { AiUsageService } from "./ai-usage.service";

/** HTTP side of ai_calls: the admin reads what every AI call did and cost. */
@Module({
  imports: [TypeOrmModule.forFeature([AiCall])],
  controllers: [AdminAiUsageController],
  providers: [AiUsageService],
  exports: [AiUsageService],
})
export class AiUsageModule {}
