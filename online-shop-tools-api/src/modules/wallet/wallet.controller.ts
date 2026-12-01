import { Body, Controller, Get, Post, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { User } from "../../entities/user.entity";
import { CreditPaymentService } from "./credit-payment.service";
import { PurchaseDto, VerifyPaymentDto } from "./dto/wallet.dto";
import { WalletService } from "./wallet.service";

@ApiTags("Wallet")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller()
export class WalletController {
  constructor(
    private readonly wallets: WalletService,
    private readonly payments: CreditPaymentService,
  ) {}

  @Get("wallet")
  @ApiOperation({ summary: "My credit balance and the current costs" })
  wallet(@CurrentUser("id") userId: string) {
    return this.wallets.wallet(userId);
  }

  @Get("wallet/transactions")
  @ApiOperation({ summary: "My credit history, newest first" })
  transactions(@CurrentUser("id") userId: string, @Query() pagination: PaginationDto) {
    return this.wallets.myTransactions(userId, pagination);
  }

  @Get("wallet/payments")
  @ApiOperation({ summary: "My package purchases, newest first" })
  myPayments(@CurrentUser("id") userId: string, @Query() pagination: PaginationDto) {
    return this.wallets.myPayments(userId, pagination);
  }

  @Get("credit-packages")
  @ApiOperation({ summary: "Credit packages on sale" })
  packages() {
    return this.wallets.packages();
  }

  @Post("wallet/purchases")
  @ApiOperation({
    summary: "Start buying a credit package",
    description:
      "Returns `payUrl`; send the buyer there. ZarinPal returns them to `WEB_URL/payment/callback`.",
  })
  @ApiResponse({ status: 503, description: "ZarinPal is unavailable; nothing was charged." })
  purchase(@CurrentUser() user: User, @Body() dto: PurchaseDto) {
    return this.payments.purchase(user.id, user.phone, dto.packageId);
  }

  @Post("wallet/purchases/verify")
  @ApiOperation({
    summary: "Finish a purchase after ZarinPal's callback",
    description: "Send the callback's `Authority`. Paid → credits are added once. Safe to repeat.",
  })
  @ApiResponse({ status: 503, description: "ZarinPal did not answer; call again later." })
  verify(@CurrentUser("id") userId: string, @Body() dto: VerifyPaymentDto) {
    return this.payments.verify(userId, dto.authority);
  }
}
