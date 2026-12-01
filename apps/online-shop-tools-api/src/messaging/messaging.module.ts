import { Module } from "@nestjs/common";

import { MessagingWorker } from "./messaging-worker.service";
import { RabbitMq } from "./rabbitmq.service";

/**
 * Worker-side messaging: publishes the outbox to RabbitMQ and runs registered
 * handlers. Import it in a feature's worker module and register handlers with
 * MessagingWorker. Producers do not need it: `enqueueMessage` only writes to the database.
 */
@Module({
  providers: [RabbitMq, MessagingWorker],
  exports: [RabbitMq, MessagingWorker],
})
export class MessagingModule {}
