import { AiCallStatus } from "../entities/ai-call.entity";
import { OpenAiError, OpenAiNetworkError } from "./openai-images.client";

/** The provider asked us to slow down (HTTP 429). Thrown by the test fault injection. */
export class AiRateLimitedError extends Error {
  constructor(readonly retryAfterSeconds: number) {
    super(`AI provider rate limited, retry after ${retryAfterSeconds}s`);
  }
}

/** The call took longer than AI_TIMEOUT_MS and was aborted. */
export class AiTimeoutError extends Error {
  override name = "AiTimeoutError";

  constructor(ms: number) {
    super(`AI call timed out after ${ms} ms`);
  }
}

/** A failed call, classified: what to record and what the job should do. */
export interface AiCallFailure {
  status: AiCallStatus;
  /** true: an outage or a limit, the job is deferred; false: this row fails and is refunded. */
  defer: boolean;
  /** Pause every worker for this long before the next call. */
  pauseSeconds: number | null;
  /** Saved as the row's failure_reason when it fails. */
  reason: string;
  httpStatus: number | null;
  errorType: string | null;
  errorCode: string | null;
  errorMessage: string;
  requestId: string | null;
  providerProcessingMs: number | null;
  responseHeaders: Record<string, string> | null;
  response: unknown;
}

/** Without a Retry-After, a 429 pauses every worker this long. */
const DEFAULT_RATE_LIMIT_PAUSE_SECONDS = 20;
/** Out of money or a bad key will not fix itself soon: call again rarely. */
const ACCOUNT_PROBLEM_PAUSE_SECONDS = 300;

/**
 * Decides what a failed call means. Provider-side or account-wide problems (429,
 * quota, key, 5xx, network) defer the job, so a seller is not refunded for our
 * outage before JOB_MAX_WAIT_MINUTES; problems with this row's photos fail it.
 */
export function classifyAiFailure(error: unknown): AiCallFailure {
  const message = error instanceof Error ? error.message : String(error);
  const base = {
    httpStatus: null,
    errorType: null,
    errorCode: null,
    errorMessage: message,
    requestId: null,
    providerProcessingMs: null,
    responseHeaders: null,
    response: null,
    pauseSeconds: null,
  };

  if (error instanceof AiRateLimitedError) {
    return {
      ...base,
      status: "rate_limited",
      defer: true,
      pauseSeconds: error.retryAfterSeconds,
      reason: message,
    };
  }
  if (error instanceof AiTimeoutError) {
    return { ...base, status: "timed_out", defer: false, reason: message };
  }
  if (error instanceof OpenAiNetworkError) {
    return { ...base, status: "network_error", defer: true, reason: message };
  }
  if (!(error instanceof OpenAiError)) {
    return { ...base, status: "error", defer: false, reason: message };
  }

  const { details } = error;
  const provider = {
    ...base,
    httpStatus: details.httpStatus,
    errorType: details.type,
    errorCode: details.code,
    requestId: details.requestId,
    providerProcessingMs: details.processingMs,
    responseHeaders: details.headers,
    response: details.body,
  };
  const status = details.httpStatus ?? 0;

  if (details.type === "invalid_response") {
    return { ...provider, status: "invalid_response", defer: false, reason: message };
  }
  if (status === 429 && details.code === "insufficient_quota") {
    return {
      ...provider,
      status: "quota_exceeded",
      defer: true,
      pauseSeconds: ACCOUNT_PROBLEM_PAUSE_SECONDS,
      reason: "The AI account is out of credit",
    };
  }
  if (status === 429) {
    return {
      ...provider,
      status: "rate_limited",
      defer: true,
      pauseSeconds: details.retryAfterSeconds ?? DEFAULT_RATE_LIMIT_PAUSE_SECONDS,
      reason: message,
    };
  }
  if (status === 401 || status === 403 || status === 404) {
    return {
      ...provider,
      status: "auth_error",
      defer: true,
      pauseSeconds: ACCOUNT_PROBLEM_PAUSE_SECONDS,
      reason: message,
    };
  }
  if (details.code === "moderation_blocked") {
    return {
      ...provider,
      status: "moderation_blocked",
      defer: false,
      reason: "The AI provider's safety system refused these photos",
    };
  }
  if (status >= 400 && status < 500) {
    return { ...provider, status: "rejected", defer: false, reason: message };
  }
  return { ...provider, status: "provider_error", defer: true, reason: message };
}
