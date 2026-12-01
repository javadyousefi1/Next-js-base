import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { CatalogItem } from "../../entities/catalog-item.entity";
import { CatalogController } from "./catalog.controller";
import { CatalogService } from "./catalog.service";

/** HTTP side of the catalog: uploads write originals, rows and outbox events. */
@Module({
  imports: [TypeOrmModule.forFeature([CatalogItem])],
  controllers: [CatalogController],
  providers: [CatalogService],
})
export class CatalogModule {}
