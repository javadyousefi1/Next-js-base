import { randomUUID } from "node:crypto";

import { Injectable, Logger, NotFoundException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { DataSource } from "typeorm";

import { CreditPackage } from "../../entities/credit-package.entity";
import { CreditPayment, CreditPaymentStatus } from "../../entities/credit-payment.entity";
import { WalletTransactionType } from "../../entities/wallet-transaction.entity";
import { applyToWallet } from "./ledger";
import { VerifyResult, ZarinPalClient, ZarinPalUnavailableError } from "./zarinpal.client";

/** An unfinished payment older than this is checked with ZarinPal by the sweeper. */
export const PAYMENT_SWEEP_AFTER_MINUTES = 15;
const SWEEP_BATCH_SIZE = 50;
const REFERENCE_TYPE = "credit_payment";

/**
 * Buying a credit package:
 * 1. `purchase` saves the payment (a snapshot of the package) and opens a ZarinPal
 *    session; the frontend sends the buyer to `payUrl`.
 * 2. ZarinPal returns the buyer to `WEB_URL/payment/callback?Authority=…&Status=…`;
 *    the frontend calls `verify` with the authority.
 * 3. `verify` asks ZarinPal and, if paid, adds the credits in the same transaction
 *    that marks the payment paid. Repeating it is harmless.
 * If the buyer never comes back, the sweeper verifies the payment instead, so paid
 * money always becomes credits.
 */
@Injectable()
export class CreditPaymentService {
  private readonly logger = new Logger(CreditPaymentService.name);

  constructor(
    private readonly db: DataSource,
    private readonly zarinpal: ZarinPalClient,
    private readonly config: ConfigService,
  ) {}

  async purchase(userId: string, phone: string, packageId: string) {
    const pack = await this.db.manager.findOneBy(CreditPackage, { id: packageId, active: true });
    if (!pack) throw new NotFoundException("Credit package not found");

    const id = randomUUID();
    await this.db.manager.insert(CreditPayment, {
      id,
      userId,
      packageId,
      credits: pack.credits,
      amountToman: pack.priceToman,
    });
    try {
      const { authority, payUrl } = await this.zarinpal.request({
        amountToman: pack.priceToman,
        description: `${pack.name} (${pack.credits} credits)`,
        callbackUrl: `${this.config.getOrThrow<string>("webUrl")}/payment/callback`,
        mobile: phone,
      });
      await this.db.manager.update(CreditPayment, id, { authority });
      return { paymentId: id, payUrl };
    } catch (error) {
      // No session was opened, so no money can arrive for this payment.
      await this.db.manager.update(CreditPayment, id, {
        status: CreditPaymentStatus.Failed,
        failureReason: (error as Error).message,
      });
      throw error;
    }
  }

  /** Called by the frontend after ZarinPal's callback. Safe to call again. */
  async verify(userId: string, authority: string) {
    const payment = await this.db.manager.findOneBy(CreditPayment, { authority, userId });
    if (!payment) throw new NotFoundException("Payment not found");
    if (payment.status === CreditPaymentStatus.Initiated) {
      const result = await this.zarinpal.verify(authority, payment.amountToman);
      await this.settle(payment, result, CreditPaymentStatus.Failed);
    }
    return this.toResponse(
      await this.db.manager.findOneByOrFail(CreditPayment, { id: payment.id }),
    );
  }

  /**
   * Finishes one batch of payments still open after PAYMENT_SWEEP_AFTER_MINUTES:
   * paid ones get their credits, the rest expire. Payments ZarinPal cannot answer
   * for now stay open for the next run. Returns how many it looked at.
   */
  async sweep(): Promise<number> {
    const open = await this.db.manager
      .createQueryBuilder(CreditPayment, "payment")
      .where("payment.status = :status", { status: CreditPaymentStatus.Initiated })
      .andWhere("payment.createdAt < now() - make_interval(mins => :minutes)", {
        minutes: PAYMENT_SWEEP_AFTER_MINUTES,
      })
      .orderBy("payment.createdAt")
      .limit(SWEEP_BATCH_SIZE)
      .getMany();

    for (const payment of open) {
      if (!payment.authority) {
        const result = { paid: false as const, reason: "No payment session was opened" };
        await this.settle(payment, result, CreditPaymentStatus.Expired);
        continue;
      }
      try {
        const result = await this.zarinpal.verify(payment.authority, payment.amountToman);
        await this.settle(payment, result, CreditPaymentStatus.Expired);
      } catch (error) {
        if (!(error instanceof ZarinPalUnavailableError)) throw error;
        this.logger.warn(`Payment ${payment.id} stays open: ${error.message}`);
      }
    }
    return open.length;
  }

  /** Records ZarinPal's answer once: the first settle wins, later ones do nothing. */
  private async settle(
    payment: CreditPayment,
    result: VerifyResult,
    unpaidStatus: CreditPaymentStatus.Failed | CreditPaymentStatus.Expired,
  ): Promise<void> {
    await this.db.transaction(async (tx) => {
      const locked = await tx.findOne(CreditPayment, {
        where: { id: payment.id },
        lock: { mode: "pessimistic_write" },
      });
      if (locked?.status !== CreditPaymentStatus.Initiated) return;

      if ("reason" in result) {
        await tx.update(CreditPayment, payment.id, {
          status: unpaidStatus,
          failureReason: result.reason,
        });
        return;
      }
      await tx.update(CreditPayment, payment.id, {
        status: CreditPaymentStatus.Paid,
        refId: result.refId,
        cardPan: result.cardPan,
        paidAt: () => "now()",
      });
      await applyToWallet(tx, {
        userId: locked.userId,
        amount: locked.credits,
        type: WalletTransactionType.Purchase,
        referenceType: REFERENCE_TYPE,
        referenceId: locked.id,
      });
      this.logger.log(`Payment ${locked.id} paid: ${locked.credits} credits to ${locked.userId}`);
    });
  }

  toResponse(payment: CreditPayment) {
    const { id, packageId, credits, amountToman, status, refId, failureReason, createdAt, paidAt } =
      payment;
    return { id, packageId, credits, amountToman, status, refId, failureReason, createdAt, paidAt };
  }
}
