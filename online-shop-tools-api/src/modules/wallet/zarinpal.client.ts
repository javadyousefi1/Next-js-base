import { Injectable, Logger, ServiceUnavailableException } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";

const HOST_PRODUCTION = "https://payment.zarinpal.com";
const HOST_SANDBOX = "https://sandbox.zarinpal.com";
/** Request accepted, or verify captured the money. */
const CODE_SUCCESS = 100;
/** Verify: this payment was already verified before (still a success). */
const CODE_ALREADY_VERIFIED = 101;

/** ZarinPal sends `data: []` and an `errors` object when a request fails. */
interface ZarinPalResponse<T> {
  data?: T | [];
  errors?: { code?: number; message?: string } | [];
}

export type VerifyResult =
  | { paid: true; refId: string | null; cardPan: string | null }
  | { paid: false; reason: string };

/**
 * The two ZarinPal calls we need (API v4, amounts in Toman). Network and gateway
 * errors throw `ZarinPalUnavailableError`, so callers can tell "not paid" from
 * "could not ask".
 */
@Injectable()
export class ZarinPalClient {
  private readonly logger = new Logger(ZarinPalClient.name);
  private readonly host: string;
  private readonly timeoutMs: number;

  constructor(private readonly config: ConfigService) {
    this.host = config.get<boolean>("zarinpal.sandbox") ? HOST_SANDBOX : HOST_PRODUCTION;
    this.timeoutMs = config.get<number>("zarinpal.timeoutMs") ?? 15_000;
  }

  /** Opens a payment session; the buyer pays at the returned URL. */
  async request(input: {
    amountToman: number;
    description: string;
    callbackUrl: string;
    mobile?: string;
  }): Promise<{ authority: string; payUrl: string }> {
    const response = await this.post<{ code: number; authority: string }>(
      "/pg/v4/payment/request.json",
      {
        merchant_id: this.merchantId(),
        amount: input.amountToman,
        currency: "IRT",
        description: input.description,
        callback_url: input.callbackUrl,
        ...(input.mobile ? { metadata: { mobile: input.mobile } } : {}),
      },
    );
    const data = pickData(response);
    if (data?.code !== CODE_SUCCESS || !data.authority) {
      throw new ZarinPalUnavailableError(`request rejected: ${describeError(response)}`);
    }
    return { authority: data.authority, payUrl: `${this.host}/pg/StartPay/${data.authority}` };
  }

  /** Captures the payment. Must be sent the same amount as the request. */
  async verify(authority: string, amountToman: number): Promise<VerifyResult> {
    const response = await this.post<{ code: number; ref_id?: number; card_pan?: string }>(
      "/pg/v4/payment/verify.json",
      { merchant_id: this.merchantId(), amount: amountToman, authority },
    );
    const data = pickData(response);
    if (data?.code === CODE_SUCCESS || data?.code === CODE_ALREADY_VERIFIED) {
      return {
        paid: true,
        refId: data.ref_id != null ? String(data.ref_id) : null,
        cardPan: data.card_pan ?? null,
      };
    }
    const code = data?.code ?? errorsOf(response)?.code;
    // A code is ZarinPal's answer about this payment (e.g. -51 not paid); no code
    // means we did not get a real answer, so the payment stays undecided.
    if (typeof code !== "number") throw new ZarinPalUnavailableError(describeError(response));
    return { paid: false, reason: `ZarinPal ${describeError(response)}` };
  }

  private merchantId(): string {
    const id = this.config.get<string>("zarinpal.merchantId");
    if (!id || id.length !== 36) {
      throw new ZarinPalUnavailableError("ZARINPAL_MERCHANT_ID is missing or invalid");
    }
    return id;
  }

  private async post<T>(path: string, body: unknown): Promise<ZarinPalResponse<T>> {
    let response: Response;
    try {
      response = await fetch(`${this.host}${path}`, {
        method: "POST",
        headers: { "content-type": "application/json", accept: "application/json" },
        body: JSON.stringify(body),
        signal: AbortSignal.timeout(this.timeoutMs),
      });
    } catch (error) {
      const cause = (error as { cause?: { code?: string } }).cause?.code;
      this.logger.error(`ZarinPal ${path} unreachable: ${(error as Error).message} ${cause ?? ""}`);
      throw new ZarinPalUnavailableError("the gateway is unreachable");
    }
    const text = await response.text();
    try {
      return JSON.parse(text) as ZarinPalResponse<T>;
    } catch {
      this.logger.error(`ZarinPal ${path} answered ${response.status}: ${text.slice(0, 300)}`);
      throw new ZarinPalUnavailableError(`unexpected answer (${response.status})`);
    }
  }
}

/** ZarinPal could not be asked, or did not give a usable answer. Try again later. */
export class ZarinPalUnavailableError extends ServiceUnavailableException {
  constructor(detail: string) {
    super(`Payment gateway unavailable: ${detail}`);
  }
}

function pickData<T>(response: ZarinPalResponse<T>): T | undefined {
  const data = response?.data;
  return data && !Array.isArray(data) && Object.keys(data).length ? data : undefined;
}

function errorsOf(response: ZarinPalResponse<unknown>) {
  const errors = response?.errors;
  return errors && !Array.isArray(errors) ? errors : undefined;
}

function describeError(response: ZarinPalResponse<unknown>): string {
  const data = pickData(response) as { code?: number; message?: string } | undefined;
  const source = typeof data?.code === "number" ? data : errorsOf(response);
  return `code ${source?.code ?? "unknown"}: ${source?.message ?? "no message"}`;
}
