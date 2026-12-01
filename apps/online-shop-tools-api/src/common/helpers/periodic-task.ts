import { Logger } from "@nestjs/common";

/**
 * Runs `run` now and then every `intervalMs`, never two runs at once.
 * `stop()` prevents new runs and waits for the current one to finish.
 */
export class PeriodicTask {
  private timer?: ReturnType<typeof setInterval>;
  private running?: Promise<void>;
  private stopped = false;

  constructor(
    private readonly logger: Logger,
    private readonly name: string,
    private readonly intervalMs: number,
    private readonly run: () => Promise<void>,
  ) {}

  get isStopped() {
    return this.stopped;
  }

  start() {
    this.timer = setInterval(() => this.trigger(), this.intervalMs);
    this.trigger();
  }

  async stop() {
    this.stopped = true;
    clearInterval(this.timer);
    await this.running;
  }

  private trigger() {
    if (this.stopped || this.running) return;
    this.running = this.run()
      .catch((error: unknown) =>
        this.logger.warn(`${this.name} failed: ${error instanceof Error ? error.message : error}`),
      )
      .finally(() => {
        this.running = undefined;
      });
  }
}
