import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { Background } from "../../entities/background.entity";
import { CatalogItem } from "../../entities/catalog-item.entity";
import { Generation } from "../../entities/generation.entity";
import { ModelPose } from "../../entities/model-pose.entity";
import { Model } from "../../entities/model.entity";
import { Pose } from "../../entities/pose.entity";
import { AiUsageModule } from "../ai-usage/ai-usage.module";
import { AdminGenerationController } from "./admin-generation.controller";
import { GenerationController } from "./generation.controller";
import { GenerationService } from "./generation.service";

/** HTTP side of generations: requests are saved with their job and read back. */
@Module({
  imports: [
    TypeOrmModule.forFeature([Generation, CatalogItem, Model, Pose, Background, ModelPose]),
    AiUsageModule,
  ],
  controllers: [GenerationController, AdminGenerationController],
  providers: [GenerationService],
})
export class GenerationModule {}
