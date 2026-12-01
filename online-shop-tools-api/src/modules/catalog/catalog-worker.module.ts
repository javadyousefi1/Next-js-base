import { Module } from "@nestjs/common";

import { AiModule } from "../../ai/ai.module";
import { JobsModule } from "../../jobs/jobs.module";
import { CatalogJobHandler } from "./catalog-job.handler";
import { CatalogProcessor } from "./catalog-processor.service";

/** Background side of the catalog: step 1, preparing each item's garment image. */
@Module({
  imports: [JobsModule, AiModule],
  providers: [CatalogProcessor, CatalogJobHandler],
})
export class CatalogWorkerModule {}
