/**
 * A minimal client for OpenAI's `POST /images/edits`, on plain `fetch`: no SDK,
 * so nothing retries behind our back (a retry is a second paid image), and every
 * header and field of the response is ours to record.
 */

export interface OpenAiConnection {
  apiKey: string;
  /** `https://api.openai.com/v1`, or a relay with the same API. */
  baseUrl: string;
  organization?: string;
  project?: string;
}

/** One input picture, already in a format the API accepts (png, webp, jpeg). */
export interface EditImage {
  name: string;
  type: "image/png" | "image/webp" | "image/jpeg";
  data: Buffer;
  /** Its size in px, for the ai_calls record only (not sent). */
  width?: number;
  height?: number;
}

/** The form fields we send. Images go as repeated `image[]` parts, in this order. */
export interface ImageEditRequest {
  model: string;
  prompt: string;
  images: EditImage[];
  quality: string;
  size: string;
  output_format: "webp" | "png" | "jpeg";
  moderation: "auto" | "low";
  n: 1;
}

/** Token usage as the API reports it (GPT Image models). */
export interface ImageUsage {
  input_tokens: number;
  input_tokens_details?: { image_tokens?: number; text_tokens?: number; cached_tokens?: number };
  output_tokens: number;
  output_tokens_details?: { image_tokens?: number; text_tokens?: number };
  total_tokens: number;
}

/** The JSON body of a successful edit. */
export interface ImagesResponseBody {
  created: number;
  background?: string;
  output_format?: string;
  quality?: string;
  size?: string;
  data?: { b64_json?: string; revised_prompt?: string }[];
  usage?: ImageUsage;
  [field: string]: unknown;
}

/** What one successful call gave back. */
export interface ImageEditResult {
  image: Buffer;
  httpStatus: number;
  requestId: string | null;
  /** `openai-processing-ms`: time OpenAI says it spent. */
  processingMs: number | null;
  /** `x-ratelimit-*`, `openai-*`, `x-request-id` and `retry-after*` headers. */
  headers: Record<string, string>;
  /** The whole body, with each image replaced by its size (see `withoutImages`). */
  body: ImagesResponseBody;
}

/** The API answered with an error status, or with a body we cannot use. */
export class OpenAiError extends Error {
  override name = "OpenAiError";

  constructor(
    message: string,
    readonly details: {
      httpStatus: number | null;
      type: string | null;
      code: string | null;
      param: string | null;
      requestId: string | null;
      processingMs: number | null;
      retryAfterSeconds: number | null;
      headers: Record<string, string>;
      body: unknown;
    },
  ) {
    super(message);
  }
}

/** A successful answer we cannot use (no image, or bytes that are not one): paid for, so keep it all. */
export function invalidResponse(
  message: string,
  answer: Pick<ImageEditResult, "httpStatus" | "requestId" | "processingMs" | "headers"> & {
    body: unknown;
  },
): OpenAiError {
  const { httpStatus, requestId, processingMs, headers, body } = answer;
  return new OpenAiError(message, {
    httpStatus,
    type: "invalid_response",
    code: null,
    param: null,
    requestId,
    processingMs,
    retryAfterSeconds: null,
    headers,
    body,
  });
}

/** The request never got an answer (DNS, TLS, connection reset, our abort). */
export class OpenAiNetworkError extends Error {
  override name = "OpenAiNetworkError";
}

export type FetchLike = typeof fetch;

export class OpenAiImages {
  constructor(
    private readonly connection: OpenAiConnection,
    private readonly fetchFn: FetchLike = fetch,
  ) {}

  /** Calls `POST /images/edits` once. Throws OpenAiError, OpenAiNetworkError or the abort reason. */
  async edit(request: ImageEditRequest, signal?: AbortSignal): Promise<ImageEditResult> {
    const form = new FormData();
    for (const image of request.images) {
      form.append(
        "image[]",
        new Blob([new Uint8Array(image.data)], { type: image.type }),
        image.name,
      );
    }
    form.append("model", request.model);
    form.append("prompt", request.prompt);
    form.append("quality", request.quality);
    form.append("size", request.size);
    form.append("output_format", request.output_format);
    form.append("moderation", request.moderation);
    form.append("n", String(request.n));

    let response: Response;
    try {
      response = await this.fetchFn(`${this.connection.baseUrl}/images/edits`, {
        method: "POST",
        headers: this.headers(),
        body: form,
        signal,
      });
    } catch (error) {
      if (signal?.aborted) throw signal.reason;
      throw new OpenAiNetworkError(
        `OpenAI request failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }

    const headers = interestingHeaders(response.headers);
    const requestId = response.headers.get("x-request-id");
    const processingMs = numberOrNull(response.headers.get("openai-processing-ms"));
    const text = await response.text().catch(() => "");
    const json = parseJson(text);

    if (!response.ok) {
      const error = (json as { error?: Record<string, unknown> } | undefined)?.error ?? {};
      throw new OpenAiError(
        `OpenAI ${response.status}: ${stringOrNull(error.message) ?? (text.slice(0, 300) || response.statusText)}`,
        {
          httpStatus: response.status,
          type: stringOrNull(error.type),
          code: stringOrNull(error.code),
          param: stringOrNull(error.param),
          requestId,
          processingMs,
          retryAfterSeconds: retryAfterSeconds(response.headers),
          headers,
          body: json ?? text.slice(0, 2000),
        },
      );
    }

    const body = json as ImagesResponseBody | undefined;
    const b64 = body?.data?.[0]?.b64_json;
    if (!body || typeof b64 !== "string" || !b64) {
      throw invalidResponse("OpenAI answered without an image", {
        httpStatus: response.status,
        requestId,
        processingMs,
        headers,
        body: body ? withoutImages(body) : text.slice(0, 2000),
      });
    }
    return {
      image: Buffer.from(b64, "base64"),
      httpStatus: response.status,
      requestId,
      processingMs,
      headers,
      body: withoutImages(body),
    };
  }

  private headers(): Record<string, string> {
    const { apiKey, organization, project } = this.connection;
    return {
      Authorization: `Bearer ${apiKey}`,
      ...(organization ? { "OpenAI-Organization": organization } : {}),
      ...(project ? { "OpenAI-Project": project } : {}),
    };
  }
}

/** The body without the base64 images (megabytes each); each keeps its decoded size. */
export function withoutImages(body: ImagesResponseBody): ImagesResponseBody {
  return {
    ...body,
    data: body.data?.map(({ b64_json, ...rest }) => ({
      ...rest,
      ...(typeof b64_json === "string"
        ? { b64_json_bytes: Buffer.byteLength(b64_json, "base64") }
        : {}),
    })),
  };
}

/** Seconds from `retry-after-ms` or `retry-after` (seconds or an HTTP date). */
export function retryAfterSeconds(headers: Headers): number | null {
  const ms = numberOrNull(headers.get("retry-after-ms"));
  if (ms !== null) return Math.max(1, Math.ceil(ms / 1000));
  const value = headers.get("retry-after");
  if (!value) return null;
  const seconds = Number(value);
  if (Number.isFinite(seconds)) return Math.max(1, Math.ceil(seconds));
  const date = Date.parse(value);
  return Number.isNaN(date) ? null : Math.max(1, Math.ceil((date - Date.now()) / 1000));
}

function interestingHeaders(headers: Headers): Record<string, string> {
  const kept: Record<string, string> = {};
  headers.forEach((value, name) => {
    if (
      name.startsWith("x-ratelimit-") ||
      name.startsWith("openai-") ||
      name === "x-request-id" ||
      name.startsWith("retry-after") ||
      name === "date"
    ) {
      kept[name] = value;
    }
  });
  return kept;
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

function numberOrNull(value: string | null): number | null {
  if (value === null || value === "") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function stringOrNull(value: unknown): string | null {
  return typeof value === "string" ? value : null;
}
