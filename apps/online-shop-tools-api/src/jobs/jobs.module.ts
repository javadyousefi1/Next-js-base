import { Module } from "@nestjs/common";

import { MessagingModule } from "../messaging/messaging.module";
import { JobReconciler } from "./job-reconciler.service";

/** Worker-side support for row jobs: the reconciler that recovers lost jobs. */
@Module({
  imports: [MessagingModule],
  providers: [JobReconciler],
  exports: [JobReconciler, MessagingModule],
})
export class JobsModule {}
