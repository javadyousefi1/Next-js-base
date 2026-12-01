import {
  BeforeApplicationShutdown,
  Injectable,
  Logger,
  OnApplicationBootstrap,
} from "@nestjs/common";

import { PeriodicTask } from "../../common/helpers/periodic-task";
import { CreditPaymentService } from "./credit-payment.service";

const SWEEP_INTERVAL_MS = 60_000;

/** Every minute, finishes purchases whose buyer never came back from ZarinPal. */
@Injectable()
export class PaymentSweeper implements OnApplicationBootstrap, BeforeApplicationShutdown {
  private readonly task: PeriodicTask;

  constructor(payments: CreditPaymentService) {
    this.task = new PeriodicTask(
      new Logger(PaymentSweeper.name),
      "Payment sweep",
      SWEEP_INTERVAL_MS,
      async () => {
        await payments.sweep();
      },
    );
  }

  onApplicationBootstrap() {
    this.task.start();
  }

  beforeApplicationShutdown() {
    return this.task.stop();
  }
}
