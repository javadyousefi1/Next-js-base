import { randomUUID } from "node:crypto";

import { BadRequestException, Injectable, NotFoundException } from "@nestjs/common";
import { DataSource } from "typeorm";

import { PaginationDto } from "../../common/dto/pagination.dto";
import { pageWindow, paginated } from "../../common/helpers/paginated";
import { CreditPackage } from "../../entities/credit-package.entity";
import { CreditPayment } from "../../entities/credit-payment.entity";
import { Setting } from "../../entities/setting.entity";
import { User } from "../../entities/user.entity";
import { WalletTransaction, WalletTransactionType } from "../../entities/wallet-transaction.entity";
import { CreditPaymentService } from "./credit-payment.service";
import {
  AdjustWalletDto,
  AdminListDto,
  CreateCreditPackageDto,
  UpdateCreditPackageDto,
  UpdateCreditSettingsDto,
} from "./dto/wallet.dto";
import { applyToWallet, CREDIT_SETTING_KEYS, readBalance, readCreditSettings } from "./ledger";

/** Reading wallets, and the admin's packages, settings and manual adjustments. */
@Injectable()
export class WalletService {
  constructor(
    private readonly db: DataSource,
    private readonly payments: CreditPaymentService,
  ) {}

  /** The balance and what things cost right now. */
  async wallet(userId: string) {
    const [balance, { catalogCost, generationCost }] = await Promise.all([
      readBalance(this.db.manager, userId),
      readCreditSettings(this.db.manager),
    ]);
    return { userId, balance, costs: { catalog: catalogCost, generation: generationCost } };
  }

  async transactions({ page, limit, userId }: AdminListDto) {
    const [rows, total] = await this.db.manager.findAndCount(WalletTransaction, {
      where: userId ? { userId } : {},
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow({ page, limit }),
    });
    return paginated(rows, total, { page, limit });
  }

  async paymentsOf({ page, limit, userId }: AdminListDto) {
    const [rows, total] = await this.db.manager.findAndCount(CreditPayment, {
      where: userId ? { userId } : {},
      order: { createdAt: "DESC", id: "DESC" },
      ...pageWindow({ page, limit }),
    });
    const data = rows.map((row) => ({ ...this.payments.toResponse(row), userId: row.userId }));
    return paginated(data, total, { page, limit });
  }

  /** Active packages for buyers, cheapest first; all packages for the admin. */
  packages(includeInactive = false) {
    return this.db.manager.find(CreditPackage, {
      where: includeInactive ? {} : { active: true },
      order: { priceToman: "ASC", createdAt: "ASC" },
    });
  }

  async createPackage(dto: CreateCreditPackageDto) {
    const id = randomUUID();
    await this.db.manager.insert(CreditPackage, { id, active: true, ...dto });
    return this.db.manager.findOneByOrFail(CreditPackage, { id });
  }

  /** Changes apply to new purchases only; started ones keep their snapshot. */
  async updatePackage(id: string, dto: UpdateCreditPackageDto) {
    const { affected } = await this.db.manager.update(CreditPackage, id, dto);
    if (!affected) throw new NotFoundException("Credit package not found");
    return this.db.manager.findOneByOrFail(CreditPackage, { id });
  }

  settings() {
    return readCreditSettings(this.db.manager);
  }

  /** New costs apply to new requests; existing ones keep what they were charged. */
  async updateSettings(dto: UpdateCreditSettingsDto) {
    const changes = Object.entries(dto)
      .filter(([, value]) => value !== undefined)
      .map(([name, value]) => ({
        key: CREDIT_SETTING_KEYS[name as keyof typeof CREDIT_SETTING_KEYS],
        value,
      }));
    if (changes.length) await this.db.manager.upsert(Setting, changes, ["key"]);
    return this.settings();
  }

  /** Adds or takes credits by hand. Taking more than the balance is refused (402). */
  async adjust(adminId: string, userId: string, { amount, note }: AdjustWalletDto) {
    if (!(await this.db.manager.existsBy(User, { id: userId }))) {
      throw new NotFoundException("User not found");
    }
    if (!Number.isInteger(amount) || amount === 0) {
      throw new BadRequestException("amount must be a non-zero whole number");
    }
    const balance = await this.db.transaction((tx) =>
      applyToWallet(tx, {
        userId,
        amount,
        type: WalletTransactionType.AdminAdjustment,
        note,
        createdBy: adminId,
      }),
    );
    return { userId, balance };
  }

  myTransactions(userId: string, pagination: PaginationDto) {
    return this.transactions({ ...pagination, userId });
  }

  myPayments(userId: string, pagination: PaginationDto) {
    return this.paymentsOf({ ...pagination, userId });
  }
}
