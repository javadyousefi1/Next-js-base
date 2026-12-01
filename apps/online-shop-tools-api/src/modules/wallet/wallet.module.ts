import { Module } from "@nestjs/common";

import { AdminWalletController } from "./admin-wallet.controller";
import { CreditPaymentService } from "./credit-payment.service";
import { WalletController } from "./wallet.controller";
import { WalletService } from "./wallet.service";
import { ZarinPalClient } from "./zarinpal.client";

@Module({
  controllers: [WalletController, AdminWalletController],
  providers: [WalletService, CreditPaymentService, ZarinPalClient],
})
export class WalletModule {}
