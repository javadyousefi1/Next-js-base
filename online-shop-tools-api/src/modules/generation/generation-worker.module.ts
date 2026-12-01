import { Module } from "@nestjs/common";

import { AiModule } from "../../ai/ai.module";
import { JobsModule } from "../../jobs/jobs.module";
import { GenerationJobHandler } from "./generation-job.handler";
import { GenerationProcessor } from "./generation-processor.service";

/** Background side of generations: step 2, producing each final picture. */
@Module({
  imports: [JobsModule, AiModule],
  providers: [GenerationProcessor, GenerationJobHandler],
})
export class GenerationWorkerModule {}
