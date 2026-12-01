import { Module } from "@nestjs/common";

import { CreditPaymentService } from "./credit-payment.service";
import { PaymentSweeper } from "./payment-sweeper.service";
import { ZarinPalClient } from "./zarinpal.client";

/** Background side of credits: the payment sweeper. */
@Module({
  providers: [CreditPaymentService, ZarinPalClient, PaymentSweeper],
})
export class WalletWorkerModule {}
