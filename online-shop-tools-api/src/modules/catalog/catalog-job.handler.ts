import { Injectable, OnModuleInit } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

import { JobReconciler } from "../../jobs/job-reconciler.service";
import { JobMessage } from "../../jobs/row-jobs";
import { MessageHandler, MessagingWorker } from "../../messaging/messaging-worker.service";
import { catalogJobs } from "./catalog-job";
import { CatalogProcessor } from "./catalog-processor.service";

/** Connects the catalog job queue to the processor and to the reconciler. */
@Injectable()
export class CatalogJobHandler implements MessageHandler<JobMessage>, OnModuleInit {
  readonly queue = catalogJobs.queue;
  readonly concurrency: number;

  constructor(
    private readonly worker: MessagingWorker,
    private readonly reconciler: JobReconciler,
    private readonly processor: CatalogProcessor,
    config: ConfigService,
  ) {
    this.concurrency = config.getOrThrow<number>("workerConcurrency");
  }

  onModuleInit() {
    this.worker.register(this);
    this.reconciler.register(catalogJobs);
  }

  parse(payload: unknown) {
    return catalogJobs.parse(payload);
  }

  handle(message: JobMessage) {
    return this.processor.process(message);
  }
}
