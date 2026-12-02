import "reflect-metadata";
import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";

import { Logger } from "@nestjs/common";
import { DataSource } from "typeorm";

import { CreditPayment } from "../src/entities/credit-payment.entity";
import { WalletTransactionType } from "../src/entities/wallet-transaction.entity";
import { CatalogService } from "../src/modules/catalog/catalog.service";
import { CatalogAudience } from "../src/modules/catalog/catalog.types";
import { CreditPaymentService } from "../src/modules/wallet/credit-payment.service";
import { applyToWallet, chargeCredits, refundCharge } from "../src/modules/wallet/ledger";
import { WalletService } from "../src/modules/wallet/wallet.service";
import { ZarinPalUnavailableError } from "../src/modules/wallet/zarinpal.client";
import {
  FakeStorage,
  insertUser,
  openTestDatabase,
  skipWithoutTestDatabase,
  testConfig,
  testGarment,
  testPng,
} from "./support/test-env";

Logger.overrideLogger(false);

/** Answers like ZarinPal; `paid` decides what verify says, `down` makes it unreachable. */
class FakeZarinPal {
  paid = true;
  down = false;
  verifications = 0;
  async request() {
    if (this.down) throw new ZarinPalUnavailableError("the gateway is unreachable");
    const authority = `A${randomUUID().replace(/-/g, "")}`;
    return { authority, payUrl: `https://sandbox.zarinpal.com/pg/StartPay/${authority}` };
  }
  async verify() {
    this.verifications++;
    if (this.down) throw new ZarinPalUnavailableError("the gateway is unreachable");
    return this.paid
      ? { paid: true as const, refId: "12345", cardPan: "6037****1234" }
      : { paid: false as const, reason: "ZarinPal code -51: not paid" };
  }
}

describe("credits (PostgreSQL)", { skip: skipWithoutTestDatabase }, () => {
  let db: DataSource;
  let userId: string;
  let zarinpal: FakeZarinPal;
  let payments: CreditPaymentService;
  let wallets: WalletService;

  before(async () => {
    db = await openTestDatabase();
  });
  after(() => db?.destroy());

  beforeEach(async () => {
    await db.query(
      "TRUNCATE outbox_events, credit_payments, credit_packages, catalog_images, catalog_items, users CASCADE",
    );
    await db.query(`UPDATE settings SET value = '5' WHERE key = 'credits.catalogCost'`);
    userId = await insertUser(db, "09120000001", 0);
    zarinpal = new FakeZarinPal();
    payments = new CreditPaymentService(
      db,
      zarinpal as never,
      testConfig({ webUrl: "http://shop.test" }),
    );
    wallets = new WalletService(db, payments);
  });

  const balance = async (id = userId) =>
    (await db.query("SELECT balance FROM wallets WHERE user_id = $1", [id]))[0].balance;
  const ledgerSum = async (id = userId) =>
    (
      await db.query(
        "SELECT coalesce(sum(amount), 0)::int AS n FROM wallet_transactions WHERE user_id = $1",
        [id],
      )
    )[0].n;
  const credit = (amount: number) =>
    db.transaction((tx) =>
      applyToWallet(tx, {
        userId,
        amount,
        type: WalletTransactionType.AdminAdjustment,
        note: "test",
      }),
    );

  it("never lets the balance go below zero, even under concurrent charges", async () => {
    await credit(30);
    const results = await Promise.allSettled(
      Array.from({ length: 5 }, () =>
        db.transaction((tx) => chargeCredits(tx, userId, 10, "generation", randomUUID())),
      ),
    );
    assert.equal(results.filter(({ status }) => status === "fulfilled").length, 3);
    assert.equal(await balance(), 0);
    assert.equal(await ledgerSum(), 0, "the balance equals the ledger");
  });

  it("refunds a charge exactly once", async () => {
    await credit(20);
    const id = randomUUID();
    await db.transaction((tx) => chargeCredits(tx, userId, 7, "generation", id));
    await Promise.all(
      [1, 2, 3].map(() => db.transaction((tx) => refundCharge(tx, "generation", id, "failed"))),
    );
    assert.equal(await balance(), 20);
    await db.transaction((tx) => refundCharge(tx, "generation", randomUUID(), "never charged"));
    assert.equal(await balance(), 20);
  });

  it("lets the admin add and take credits, but not below zero", async () => {
    const adminId = await insertUser(db, "09120000002");
    assert.equal((await wallets.adjust(adminId, userId, { amount: 50, note: "gift" })).balance, 50);
    assert.equal((await wallets.adjust(adminId, userId, { amount: -20, note: "fix" })).balance, 30);
    await assert.rejects(wallets.adjust(adminId, userId, { amount: -31, note: "too much" }), {
      status: 402,
    });
    const { data } = await wallets.transactions({ page: 1, limit: 20, userId });
    assert.deepEqual(
      data.map(({ amount, createdBy }) => [amount, createdBy]),
      [
        [-20, adminId],
        [50, adminId],
      ],
    );
  });

  it("charges for a catalog item and refuses one it cannot pay for before uploading", async () => {
    const storage = new FakeStorage();
    const catalog = new CatalogService(db, null as never, storage as never, null as never);
    const png = await testPng();
    await assert.rejects(
      catalog.create(userId, testGarment(CatalogAudience.Men), { front: [{ buffer: png }] }),
      {
        status: 402,
      },
    );
    assert.equal(storage.objects.size, 0, "nothing uploaded");

    await credit(5);
    const item = await catalog.create(userId, testGarment(CatalogAudience.Men), {
      front: [{ buffer: png }],
    });
    assert.equal(item.creditsCharged, 5);
    assert.equal(await balance(), 0);
  });

  describe("buying a package", () => {
    async function startPurchase() {
      const pack = await wallets.createPackage({
        name: "Starter",
        credits: 100,
        priceToman: 50_000,
      });
      return payments.purchase(userId, "09120000001", pack.id);
    }
    const paymentRow = (id: string) => db.manager.findOneByOrFail(CreditPayment, { id });

    it("adds the credits once, however often it is verified", async () => {
      const { paymentId } = await startPurchase();
      const { authority } = await paymentRow(paymentId);
      const results = await Promise.all([1, 2, 3].map(() => payments.verify(userId, authority)));
      assert.ok(results.every(({ status }) => status === "paid"));
      assert.equal(results[0].refId, "12345");
      assert.equal(await balance(), 100);
      assert.equal(await ledgerSum(), 100);
    });

    it("keeps a later price change out of a started purchase", async () => {
      const { paymentId } = await startPurchase();
      const row = await paymentRow(paymentId);
      await wallets.updatePackage(row.packageId, { credits: 1, priceToman: 999_000 });
      await payments.verify(userId, row.authority);
      assert.equal(await balance(), 100);
      assert.equal((await paymentRow(paymentId)).amountToman, 50_000);
    });

    it("marks an unpaid purchase failed and adds nothing", async () => {
      const { paymentId } = await startPurchase();
      zarinpal.paid = false;
      const result = await payments.verify(userId, (await paymentRow(paymentId)).authority);
      assert.equal(result.status, "failed");
      assert.match(result.failureReason, /-51/);
      assert.equal(await balance(), 0);
    });

    it("keeps a purchase open while ZarinPal does not answer, then the sweeper finishes it", async () => {
      const { paymentId } = await startPurchase();
      const { authority } = await paymentRow(paymentId);
      zarinpal.down = true;
      await assert.rejects(payments.verify(userId, authority), ZarinPalUnavailableError);
      assert.equal((await paymentRow(paymentId)).status, "initiated");

      await db.query("UPDATE credit_payments SET created_at = now() - interval '20 minutes'");
      assert.equal(await payments.sweep(), 1);
      assert.equal((await paymentRow(paymentId)).status, "initiated", "still waits for an answer");

      zarinpal.down = false;
      await payments.sweep();
      assert.equal((await paymentRow(paymentId)).status, "paid");
      assert.equal(await balance(), 100);
    });

    it("expires an abandoned purchase and fails one ZarinPal refused to open", async () => {
      const { paymentId } = await startPurchase();
      zarinpal.paid = false;
      await db.query("UPDATE credit_payments SET created_at = now() - interval '20 minutes'");
      await payments.sweep();
      assert.equal((await paymentRow(paymentId)).status, "expired");

      zarinpal.down = true;
      await assert.rejects(startPurchase(), ZarinPalUnavailableError);
      const [refused] = await db.query(
        "SELECT status FROM credit_payments WHERE authority IS NULL",
      );
      assert.equal(refused.status, "failed");
    });

    it("refuses an inactive or unknown package, and another user's payment", async () => {
      const pack = await wallets.createPackage({ name: "Old", credits: 10, priceToman: 5_000 });
      await wallets.updatePackage(pack.id, { active: false });
      await assert.rejects(payments.purchase(userId, "0912", pack.id), /not found/);
      await assert.rejects(payments.purchase(userId, "0912", randomUUID()), /not found/);

      const { paymentId } = await startPurchase();
      const strangerId = await insertUser(db, "09120000009");
      await assert.rejects(
        payments.verify(strangerId, (await paymentRow(paymentId)).authority),
        /not found/,
      );
    });
  });
});
