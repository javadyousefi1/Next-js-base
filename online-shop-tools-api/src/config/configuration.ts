import { databaseConfig } from "./database.config";
import { wholeNumber } from "./env";
import { minioConfig } from "./minio.config";

export type RunMode = "all" | "api";

/**
 * What the HTTP process (main.ts) runs. `all` also runs the catalog worker in the
 * same process; `api` serves HTTP only and needs `worker.ts` running separately.
 */
export function runMode(): RunMode {
  const mode = process.env.RUN_MODE || "all";
  if (mode !== "all" && mode !== "api") throw new Error("RUN_MODE must be all or api");
  return mode;
}

/**
 * Makes the image generator stand-in behave like a real AI API in tests: take
 * time and fail for some items. Never allowed in production.
 */
function fakeAiConfig(nodeEnv: string) {
  const latencyMs = wholeNumber("FAKE_AI_LATENCY_MS", 0, 0);
  const injectFaults = process.env.FAKE_AI_FAULTS === "true";
  if (nodeEnv === "production" && (latencyMs > 0 || injectFaults)) {
    throw new Error("FAKE_AI_* settings are for tests and cannot be used in production");
  }
  return { latencyMs, injectFaults };
}

/**
 * Allowed browser origins. In development it also allows "null", the origin a
 * page opened straight from disk sends, so `api-console.html` at the repository
 * root works with a double click. Never in other environments.
 */
function corsOrigins(nodeEnv: string): string[] {
  const origins = (process.env.CORS_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((origin) => origin.trim());
  return nodeEnv === "development" ? [...origins, "null"] : origins;
}

export default () => {
  const secret = process.env.JWT_SECRET;
  if (!secret || secret.length < 32) {
    throw new Error("JWT_SECRET must contain at least 32 characters");
  }

  const nodeEnv = process.env.NODE_ENV || "development";
  const smsMode = process.env.SMS_MODE || "kavenegar";
  if (smsMode === "console" && nodeEnv !== "development" && nodeEnv !== "test") {
    throw new Error("Console SMS is available only in development and test");
  }

  const port = Number(process.env.APP_PORT || 3001);
  const configuredBaseUrl = process.env.API_PUBLIC_BASE_URL?.trim();
  if (nodeEnv === "production" && !configuredBaseUrl) {
    throw new Error("API_PUBLIC_BASE_URL is required in production");
  }

  const publicBase = new URL(configuredBaseUrl || `http://localhost:${port}`);
  if (
    !["http:", "https:"].includes(publicBase.protocol) ||
    publicBase.username ||
    publicBase.password ||
    publicBase.search ||
    publicBase.hash
  ) {
    throw new Error(
      "API_PUBLIC_BASE_URL must be an HTTP(S) URL without credentials, query or fragment",
    );
  }

  return {
    runMode: runMode(),
    port,
    publicBaseUrl: publicBase.href.replace(/\/+$/, ""),
    corsOrigins: corsOrigins(nodeEnv),
    database: databaseConfig(),
    redis: {
      host: process.env.REDIS_HOST || "localhost",
      port: Number(process.env.REDIS_PORT || 6379),
      password: process.env.REDIS_PASSWORD || undefined,
      keyPrefix: process.env.REDIS_KEY_PREFIX || "shop-tools:api:",
    },
    jwt: { secret, expiresIn: process.env.JWT_EXPIRES_IN || "7d" },
    otp: {
      ttlSeconds: Number(process.env.OTP_TTL_SECONDS || 120),
      resendCooldownSeconds: Number(process.env.OTP_RESEND_COOLDOWN_SECONDS || 90),
      maxRequestsPerHour: Number(process.env.OTP_MAX_REQUESTS_PER_HOUR || 5),
    },
    minio: minioConfig(),
    catalogGrayscale:
      process.env.CATALOG_GRAYSCALE === undefined
        ? nodeEnv === "development"
        : process.env.CATALOG_GRAYSCALE === "true",
    jobStaleMinutes: wholeNumber("JOB_STALE_MINUTES", 30, 1),
    jobMaxWaitMinutes: wholeNumber("JOB_MAX_WAIT_MINUTES", 60, 5),
    jobReconcileIntervalSeconds: wholeNumber("JOB_RECONCILE_INTERVAL_SECONDS", 300, 5),
    ai: {
      maxConcurrency: wholeNumber("AI_MAX_CONCURRENCY", 5, 1),
      maxPerMinute: wholeNumber("AI_MAX_PER_MINUTE", 60, 1),
      timeoutMs: wholeNumber("AI_TIMEOUT_MS", 120_000, 1000),
    },
    fakeAi: fakeAiConfig(nodeEnv),
    outboxRetentionDays: wholeNumber("OUTBOX_RETENTION_DAYS", 7, 1),
    workerConcurrency: wholeNumber("CATALOG_WORKER_CONCURRENCY", 10, 1, 100),
    rabbitmqUrl:
      process.env.RABBITMQ_URL || "amqp://shop_tools:local-rabbit@127.0.0.1:5672?heartbeat=15",
    webUrl: (process.env.WEB_URL || "http://localhost:3000").replace(/\/+$/, ""),
    zarinpal: {
      merchantId: process.env.ZARINPAL_MERCHANT_ID,
      sandbox: process.env.ZARINPAL_SANDBOX
        ? process.env.ZARINPAL_SANDBOX === "true"
        : nodeEnv !== "production",
      timeoutMs: wholeNumber("ZARINPAL_TIMEOUT_MS", 15_000, 1000),
    },
    sms: {
      mode: smsMode,
      apiKey: process.env.KAVENEGAR_API_KEY,
      template: process.env.KAVENEGAR_OTP_TEMPLATE,
    },
  };
};
