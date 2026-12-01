import { randomUUID } from "node:crypto";

import { HttpException, HttpStatus } from "@nestjs/common";
import { EntityManager } from "typeorm";

import { Setting } from "../../entities/setting.entity";
import { WalletTransaction, WalletTransactionType } from "../../entities/wallet-transaction.entity";

/**
 * The credit ledger. Every balance change goes through `applyToWallet`, inside
 * the caller's transaction: it locks the wallet row, adds one ledger entry and
 * updates the balance together, so the balance always equals the sum of entries.
 * An entry with a reference (a generation, a payment) is applied at most once.
 */

export interface LedgerEntry {
  userId: string;
  /** Positive adds credits, negative takes them. */
  amount: number;
  type: WalletTransactionType;
  referenceType?: string;
  referenceId?: string;
  note?: string;
  createdBy?: string;
}

/** What a credit costs; the admin changes these in the settings table. */
export interface CreditSettings {
  catalogCost: number;
  generationCost: number;
  signupBonus: number;
}

export const CREDIT_SETTING_KEYS: Record<keyof CreditSettings, string> = {
  catalogCost: "credits.catalogCost",
  generationCost: "credits.generationCost",
  signupBonus: "credits.signupBonus",
};

export class InsufficientCreditsException extends HttpException {
  constructor(balance: number, needed: number) {
    super(
      {
        statusCode: HttpStatus.PAYMENT_REQUIRED,
        error: "Payment Required",
        message: "Not enough credits",
        balance,
        needed,
      },
      HttpStatus.PAYMENT_REQUIRED,
    );
  }
}

/**
 * Applies one entry. Returns the new balance, or undefined when an entry with the
 * same type and reference already exists (nothing changes). Throws
 * InsufficientCreditsException when the balance would go below zero.
 */
export async function applyToWallet(
  tx: EntityManager,
  entry: LedgerEntry,
): Promise<number | undefined> {
  const balance = await lockWallet(tx, entry.userId);

  if (entry.referenceId) {
    const exists = await tx.existsBy(WalletTransaction, {
      type: entry.type,
      referenceType: entry.referenceType,
      referenceId: entry.referenceId,
    });
    if (exists) return undefined;
  }

  const balanceAfter = balance + entry.amount;
  if (balanceAfter < 0) throw new InsufficientCreditsException(balance, -entry.amount);

  await tx.insert(WalletTransaction, {
    id: randomUUID(),
    userId: entry.userId,
    amount: entry.amount,
    balanceAfter,
    type: entry.type,
    referenceType: entry.referenceType ?? null,
    referenceId: entry.referenceId ?? null,
    note: entry.note ?? null,
    createdBy: entry.createdBy ?? null,
  });
  await tx.query("UPDATE wallets SET balance = $2, updated_at = now() WHERE user_id = $1", [
    entry.userId,
    balanceAfter,
  ]);
  return balanceAfter;
}

/** Takes `amount` credits for a request. A zero cost records nothing. */
export async function chargeCredits(
  tx: EntityManager,
  userId: string,
  amount: number,
  referenceType: string,
  referenceId: string,
): Promise<void> {
  if (amount <= 0) return;
  await applyToWallet(tx, {
    userId,
    amount: -amount,
    type: WalletTransactionType.Charge,
    referenceType,
    referenceId,
  });
}

/** Gives back exactly what the request was charged, once. No charge, no refund. */
export async function refundCharge(
  tx: EntityManager,
  referenceType: string,
  referenceId: string,
  note: string,
): Promise<void> {
  const charge = await tx.findOneBy(WalletTransaction, {
    type: WalletTransactionType.Charge,
    referenceType,
    referenceId,
  });
  if (!charge) return;
  await applyToWallet(tx, {
    userId: charge.userId,
    amount: -charge.amount,
    type: WalletTransactionType.Refund,
    referenceType,
    referenceId,
    note,
  });
}

/** The current balance without locking; zero for a user with no wallet yet. */
export async function readBalance(tx: EntityManager, userId: string): Promise<number> {
  const [wallet] = await tx.query("SELECT balance FROM wallets WHERE user_id = $1", [userId]);
  return wallet?.balance ?? 0;
}

export async function readCreditSettings(tx: EntityManager): Promise<CreditSettings> {
  const rows = await tx.find(Setting);
  const value = (key: keyof CreditSettings) =>
    Number(rows.find((row) => row.key === CREDIT_SETTING_KEYS[key])?.value ?? 0);
  return {
    catalogCost: value("catalogCost"),
    generationCost: value("generationCost"),
    signupBonus: value("signupBonus"),
  };
}

/** Creates the wallet if needed, then locks it until the transaction ends. */
async function lockWallet(tx: EntityManager, userId: string): Promise<number> {
  await tx.query("INSERT INTO wallets (user_id) VALUES ($1) ON CONFLICT DO NOTHING", [userId]);
  const [wallet] = await tx.query("SELECT balance FROM wallets WHERE user_id = $1 FOR UPDATE", [
    userId,
  ]);
  return wallet.balance;
}
