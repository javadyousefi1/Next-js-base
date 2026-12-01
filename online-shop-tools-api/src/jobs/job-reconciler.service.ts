import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { PeriodicTask } from "../common/helpers/periodic-task";
import { RabbitMq } from "../messaging/rabbitmq.service";
import { JobRow } from "./job-row";
import { RowJobs } from "./row-jobs";

/**
 * Safety net for every registered job type: periodically re-enqueues rows whose
 * message was lost (broker data lost, parked message, bug). A queue is checked
 * only while it has no ready messages, so a backlog is never mistaken for loss.
 * It also fails and refunds rows that waited longer than JOB_MAX_WAIT_MINUTES.
 */
@Injectable()
export class JobReconciler implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly logger = new Logger(JobReconciler.name);
  private readonly jobTypes: RowJobs<JobRow>[] = [];
  private readonly task: PeriodicTask;
  private readonly staleMinutes: number;
  private readonly maxWaitMinutes: number;

  constructor(
    private readonly db: DataSource,
    private readonly rabbit: RabbitMq,
    config: ConfigService,
  ) {
    this.staleMinutes = config.getOrThrow<number>("jobStaleMinutes");
    this.maxWaitMinutes = config.getOrThrow<number>("jobMaxWaitMinutes");
    const intervalMs = config.getOrThrow<number>("jobReconcileIntervalSeconds") * 1000;
    this.task = new PeriodicTask(this.logger, "Job reconciliation", intervalMs, () =>
      this.reconcileAll(),
    );
  }

  /** Adds a job type to watch. Call before the application starts. */
  register(jobs: RowJobs<JobRow>): void {
    this.jobTypes.push(jobs);
  }

  onApplicationBootstrap() {
    this.task.start();
  }

  beforeApplicationShutdown() {
    return this.task.stop();
  }

  private async reconcileAll() {
    for (const jobs of this.jobTypes) {
      while (
        !this.task.isStopped &&
        (await jobs.expireOverdue(this.db, this.maxWaitMinutes)) === jobs.batchSize
      );
      if ((await this.rabbit.readyMessages(jobs.queue)) !== 0) continue;
      while (
        !this.task.isStopped &&
        (await jobs.recoverLost(this.db, this.staleMinutes)) === jobs.batchSize
      );
    }
  }
}
