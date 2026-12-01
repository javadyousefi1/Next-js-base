import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { JobReconciler } from "../../jobs/job-reconciler.service";
import { JobMessage } from "../../jobs/row-jobs";
import { MessageHandler, MessagingWorker } from "../../messaging/messaging-worker.service";
import { generationJobs } from "./generation-job";
import { GenerationProcessor } from "./generation-processor.service";

/** Connects the generation queue to the processor and to the reconciler. */
@Injectable()
export class GenerationJobHandler implements MessageHandler<JobMessage>, OnModuleInit {
  readonly queue = generationJobs.queue;
  readonly concurrency: number;

  constructor(
    private readonly worker: MessagingWorker,
    private readonly reconciler: JobReconciler,
    private readonly processor: GenerationProcessor,
    config: ConfigService,
  ) {
    this.concurrency = config.getOrThrow<number>("workerConcurrency");
  }

  onModuleInit() {
    this.worker.register(this);
    this.reconciler.register(generationJobs);
  }

  parse(payload: unknown) {
    return generationJobs.parse(payload);
  }

  handle(message: JobMessage) {
    return this.processor.process(message);
  }
}
