import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { CatalogItem } from "../../entities/catalog-item.entity";
import { AiUsageModule } from "../ai-usage/ai-usage.module";
import { AdminCatalogController } from "./admin-catalog.controller";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

/** HTTP side of the catalog: uploads write originals, rows and outbox events. */
@Module({
  imports: [TypeOrmModule.forFeature([CatalogItem]), AiUsageModule],
  controllers: [CatalogController, AdminCatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
