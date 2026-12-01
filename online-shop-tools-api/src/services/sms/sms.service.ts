import { BadRequestException, Injectable, Logger } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

@Injectable()
export class SmsService {
  private readonly logger = new Logger(SmsService.name);

  constructor(private readonly config: ConfigService) {}

  async sendOtp(phone: string, code: string): Promise<void> {
    if (this.config.get("sms.mode") === "console") {
      this.logger.log(`[development SMS] ${phone}: ${code}`);
      return;
    }

    const apiKey = this.config.get<string>("sms.apiKey");
    const template = this.config.get<string>("sms.template");
    if (!apiKey || !template) {
      throw new BadRequestException("سرویس پیامک پیکربندی نشده است");
    }

    const url = new URL(`https://api.kavenegar.com/v1/${apiKey}/verify/lookup.json`);
    url.search = new URLSearchParams({ receptor: phone, template, token: code }).toString();
    try {
      const response = await fetch(url, { signal: AbortSignal.timeout(10_000) });
      const body: { return?: { status?: number } } = await response.json();
      if (response.ok && body.return?.status === 200) return;
    } catch {
      this.logger.warn("Kavenegar request failed");
    }

    throw new BadRequestException("ارسال پیامک با خطا مواجه شد");
  }
}
