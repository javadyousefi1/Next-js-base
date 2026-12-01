import { randomInt } from "node:crypto";

import {
  Injectable,
  BadRequestException,
  ConflictException,
  ForbiddenException,
  HttpException,
  HttpStatus,
  Logger,
} from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { JwtService } from "@nestjs/jwt";
import { InjectRepository } from "@nestjs/typeorm";
import { DataSource, EntityManager, Repository } from "typeorm";

import { User } from "../../entities/user.entity";
import { WalletTransactionType } from "../../entities/wallet-transaction.entity";
import { CacheService } from "../../services/cache/cache.service";
import { SmsService } from "../../services/sms/sms.service";
import { applyToWallet, readCreditSettings } from "../wallet/ledger";

const OTP_KEY = (phone: string) => `otp:${phone}`;
const OTP_COOLDOWN_KEY = (phone: string) => `otp:cooldown:${phone}`;
const OTP_HOURLY_KEY = (phone: string) => `otp:hourly:${phone}`;

@Injectable()
export class AuthService {
  private readonly logger = new Logger(AuthService.name);

  constructor(
    @InjectRepository(User) private userRepository: Repository<User>,
    private jwtService: JwtService,
    private cacheService: CacheService,
    private configService: ConfigService,
    private smsService: SmsService,
    private db: DataSource,
  ) {}

  async sendOtp(phone: string): Promise<{ message: string }> {
    await this.enforceHourlyLimit(phone);
    await this.assertNotDeactivated(phone);

    // Record the number before anything can fail (SMS provider down, user
    // never types the code) to track verification state. It stays unverified
    // until verifyOtp succeeds.
    await this.recordOtpRequest(phone);

    const otp = this.generateOtp();
    const ttl = this.configService.get<number>("otp.ttlSeconds");
    const cooldown = this.configService.get<number>("otp.resendCooldownSeconds");
    await this.cacheService.set(OTP_KEY(phone), otp, ttl);
    await this.cacheService.set(OTP_COOLDOWN_KEY(phone), "1", cooldown);

    // SMS goes out AFTER the OTP is cached. If Kavenegar fails, SmsService
    // throws — the cached OTP just sits for `ttl` seconds (harmless) and
    // the user retries via /resendOtp.
    await this.smsService.sendOtp(phone, otp);

    return { message: "کد تأیید ارسال شد" };
  }

  async verifyOtp(phone: string, otp: string): Promise<{ accessToken: string; isNew: boolean }> {
    await this.assertNotDeactivated(phone);

    if (!(await this.cacheService.consumeIfMatches(OTP_KEY(phone), otp))) {
      throw new BadRequestException("کد تأیید نادرست یا منقضی شده است");
    }

    await this.cacheService.del(OTP_COOLDOWN_KEY(phone));

    const { user, isNew } = await this.db.transaction(async (tx) => {
      let user = await tx.findOne(User, { where: { phone } });
      // "New" = first successful login, including numbers that were only
      // recorded by an earlier OTP request.
      const isNew = !user || !user.isVerified;
      const verifiedAt = new Date();

      if (!user) {
        user = await tx.save(tx.create(User, { phone, isVerified: true, verifiedAt }));
      } else if (!user.isVerified) {
        await tx.update(User, user.id, { isVerified: true, verifiedAt });
      }
      // Once per user: the ledger reference makes a second grant a no-op.
      if (isNew) await this.grantSignupBonus(tx, user.id);
      return { user, isNew };
    });

    const accessToken = this.signToken(user);
    return { accessToken, isNew };
  }

  private async grantSignupBonus(tx: EntityManager, userId: string): Promise<void> {
    const { signupBonus } = await readCreditSettings(tx);
    if (signupBonus <= 0) return;
    await applyToWallet(tx, {
      userId,
      amount: signupBonus,
      type: WalletTransactionType.SignupBonus,
      referenceType: "user",
      referenceId: userId,
    });
  }

  private async assertNotDeactivated(phone: string): Promise<void> {
    const user = await this.userRepository.findOne({
      where: { phone },
      withDeleted: true,
      select: ["id", "deletedAt"],
    });
    if (user?.deletedAt) {
      throw new ForbiddenException(
        "این حساب کاربری غیرفعال شده است؛ برای فعال‌سازی با پشتیبانی تماس بگیرید",
      );
    }
  }

  /**
   * Creates an unverified user for a never-seen number (race-safe: a
   * concurrent request just hits the unique index and is ignored) and
   * stamps the request time. Soft-deleted accounts are left alone.
   * Never throws — losing this bookkeeping must not block the OTP.
   */
  private async recordOtpRequest(phone: string): Promise<void> {
    try {
      const now = new Date();
      await this.userRepository
        .createQueryBuilder()
        .insert()
        .into(User)
        .values({ phone, isVerified: false, lastOtpRequestedAt: now })
        .orIgnore()
        .execute();
      await this.userRepository.update({ phone }, { lastOtpRequestedAt: now });
    } catch (err) {
      this.logger.warn(`could not record OTP request for ${phone}: ${(err as Error).message}`);
    }
  }

  async resendOtp(phone: string): Promise<{ message: string }> {
    const onCooldown = await this.cacheService.exists(OTP_COOLDOWN_KEY(phone));
    if (onCooldown) {
      const remaining = await this.cacheService.ttl(OTP_COOLDOWN_KEY(phone));
      throw new ConflictException(`لطفاً ${remaining} ثانیه دیگر برای ارسال مجدد کد صبر کنید`);
    }

    return this.sendOtp(phone);
  }

  private async enforceHourlyLimit(phone: string): Promise<void> {
    const maxRequests = this.configService.get<number>("otp.maxRequestsPerHour");
    const count = await this.cacheService.increment(OTP_HOURLY_KEY(phone));

    if (count === 1) {
      await this.cacheService.expire(OTP_HOURLY_KEY(phone), 3600);
    }

    if (count > maxRequests) {
      const retryAfter = await this.cacheService.ttl(OTP_HOURLY_KEY(phone));
      throw new HttpException(
        {
          statusCode: HttpStatus.TOO_MANY_REQUESTS,
          error: "Too Many Requests",
          message: `تعداد درخواست کد بیشتر از حد مجاز (${maxRequests} بار در ساعت) است`,
          retryAfter,
        },
        HttpStatus.TOO_MANY_REQUESTS,
      );
    }
  }

  private generateOtp(): string {
    return randomInt(1000, 10000).toString();
  }

  private signToken(user: User): string {
    return this.jwtService.sign({ sub: user.id, phone: user.phone, role: user.role });
  }
}
