import * as assert from "node:assert/strict";
import { describe, it } from "node:test";

import { Logger } from "@nestjs/common";
import sharp = require("sharp");

import { AiTimeoutError, classifyAiFailure } from "../src/ai/ai-call-failure";
import { AiGateway } from "../src/ai/ai-gateway.service";
import { AiUnavailableError } from "../src/ai/ai-limiter.service";
import {
  FetchLike,
  ImageEditRequest,
  OpenAiError,
  OpenAiImages,
  OpenAiNetworkError,
} from "../src/ai/openai-images.client";
import { estimateCostUsd } from "../src/ai/openai-pricing";
import {
  BASE_EDIT_PROMPT_VERSION,
  baseEditPrompt,
  CATALOG_PROMPT_VERSION,
  CATALOG_SHEET_SIZE,
  GENERATION_PROMPT_VERSION,
  GENERATION_SIZE,
  generationPrompt,
} from "../src/ai/prompts";
import { BackgroundName } from "../src/entities/background.entity";
import { ModelGender } from "../src/entities/model.entity";
import { PoseName } from "../src/entities/pose.entity";
import { CatalogAudience, CatalogView } from "../src/modules/catalog/catalog.types";
import { FakeAiCallLog, testConfig, testPromptGarment, testPng } from "./support/test-env";

Logger.overrideLogger(false);

const USAGE = {
  input_tokens: 1500,
  input_tokens_details: { image_tokens: 1300, text_tokens: 200 },
  output_tokens: 1000,
  output_tokens_details: { image_tokens: 1000, text_tokens: 0 },
  total_tokens: 2500,
};

/** A fetch that records each request and answers with `respond`. */
function fakeFetch(respond: (init: RequestInit) => Response | Promise<Response>) {
  const requests: { url: string; init: RequestInit }[] = [];
  const fetchFn = (async (url: string, init: RequestInit) => {
    requests.push({ url, init });
    return respond(init);
  }) as unknown as FetchLike;
  return { fetchFn, requests };
}

function json(status: number, body: unknown, headers: Record<string, string> = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json", ...headers },
  });
}

async function webpBase64() {
  const image = await sharp({
    create: { width: 16, height: 24, channels: 3, background: "white" },
  })
    .webp()
    .toBuffer();
  return image.toString("base64");
}

function editRequest(images = 2): ImageEditRequest {
  return {
    model: "gpt-image-2.6-flare",
    prompt: "a garment",
    images: Array.from({ length: images }, (_, index) => ({
      name: `${index}.jpg`,
      type: "image/jpeg" as const,
      data: Buffer.from(`image-${index}`),
    })),
    quality: "medium",
    size: "1024x1536",
    output_format: "webp",
    moderation: "auto",
    n: 1,
  };
}

describe("OpenAI images client", () => {
  const connection = { apiKey: "sk-test", baseUrl: "https://relay.example/v1", project: "proj_1" };

  it("posts every image as image[] in order, with the parameters, and keeps headers and usage", async () => {
    const b64 = await webpBase64();
    const { fetchFn, requests } = fakeFetch(() =>
      json(
        200,
        {
          created: 1,
          size: "1024x1536",
          quality: "medium",
          data: [{ b64_json: b64 }],
          usage: USAGE,
        },
        {
          "x-request-id": "req_123",
          "openai-processing-ms": "23456",
          "x-ratelimit-remaining-requests": "4",
          "x-unrelated": "dropped",
        },
      ),
    );
    const result = await new OpenAiImages(connection, fetchFn).edit(editRequest());

    assert.equal(requests[0].url, "https://relay.example/v1/images/edits");
    const headers = requests[0].init.headers as Record<string, string>;
    assert.equal(headers.Authorization, "Bearer sk-test");
    assert.equal(headers["OpenAI-Project"], "proj_1");
    const form = requests[0].init.body as FormData;
    const images = form.getAll("image[]") as File[];
    assert.deepEqual(
      images.map((file) => file.name),
      ["0.jpg", "1.jpg"],
    );
    assert.equal(form.get("model"), "gpt-image-2.6-flare");
    assert.equal(form.get("output_format"), "webp");
    assert.equal(form.get("n"), "1");

    assert.deepEqual(result.image, Buffer.from(b64, "base64"));
    assert.equal(result.requestId, "req_123");
    assert.equal(result.processingMs, 23456);
    assert.equal(result.headers["x-ratelimit-remaining-requests"], "4");
    assert.equal(result.headers["x-unrelated"], undefined);
    assert.deepEqual(result.body.usage, USAGE);
    assert.deepEqual(result.body.data, [{ b64_json_bytes: Buffer.from(b64, "base64").length }]);
  });

  it("turns an error status into an OpenAiError with the API's type, code and retry delay", async () => {
    const { fetchFn } = fakeFetch(() =>
      json(
        429,
        { error: { message: "Slow down", type: "requests", code: "rate_limit_exceeded" } },
        { "retry-after": "7", "x-request-id": "req_429" },
      ),
    );
    const error = await new OpenAiImages(connection, fetchFn)
      .edit(editRequest())
      .catch((caught: unknown) => caught);
    assert.ok(error instanceof OpenAiError);
    assert.equal(error.details.httpStatus, 429);
    assert.equal(error.details.code, "rate_limit_exceeded");
    assert.equal(error.details.retryAfterSeconds, 7);
    assert.equal(error.details.requestId, "req_429");
    assert.match(error.message, /Slow down/);
  });

  it("reports a 200 without an image as an invalid response", async () => {
    const { fetchFn } = fakeFetch(() => json(200, { created: 1, data: [] }));
    await assert.rejects(
      new OpenAiImages(connection, fetchFn).edit(editRequest()),
      (error: unknown) => error instanceof OpenAiError && error.details.type === "invalid_response",
    );
  });

  it("reports a request that got no answer as a network error", async () => {
    const fetchFn = (async () => {
      throw new TypeError("fetch failed");
    }) as unknown as FetchLike;
    await assert.rejects(
      new OpenAiImages(connection, fetchFn).edit(editRequest()),
      OpenAiNetworkError,
    );
  });
});

describe("AI failure classification", () => {
  const providerError = (httpStatus: number, code: string | null = null, retryAfter = null) =>
    new OpenAiError("x", {
      httpStatus,
      type: null,
      code,
      param: null,
      requestId: "req",
      processingMs: null,
      retryAfterSeconds: retryAfter,
      headers: {},
      body: null,
    });

  it("defers outages and account problems, fails this row's own problems", () => {
    const cases: [unknown, string, boolean, number | null][] = [
      [providerError(429, "rate_limit_exceeded", 7 as never), "rate_limited", true, 7],
      [providerError(429), "rate_limited", true, 20],
      [providerError(429, "insufficient_quota"), "quota_exceeded", true, 300],
      [providerError(401), "auth_error", true, 300],
      [providerError(403), "auth_error", true, 300],
      [providerError(500), "provider_error", true, null],
      [providerError(503), "provider_error", true, null],
      [providerError(400, "moderation_blocked"), "moderation_blocked", false, null],
      [providerError(400, "invalid_image"), "rejected", false, null],
      [new OpenAiNetworkError("reset"), "network_error", true, null],
      [new AiTimeoutError(1000), "timed_out", false, null],
      [new Error("bad photo"), "error", false, null],
    ];
    for (const [error, status, defer, pause] of cases) {
      const failure = classifyAiFailure(error);
      assert.equal(failure.status, status, status);
      assert.equal(failure.defer, defer, `${status} defer`);
      assert.equal(failure.pauseSeconds, pause, `${status} pause`);
    }
  });
});

describe("AI cost", () => {
  it("prices each kind of token and knows snapshot names", () => {
    // 200·$5 + 1300·$8 + 1000·$30 per 1M = $0.0414
    assert.equal(estimateCostUsd("gpt-image-2.6-flare", USAGE), 0.0414);
    assert.equal(estimateCostUsd("gpt-image-2-2026-04-21", USAGE), 0.0414);
    assert.equal(estimateCostUsd("some-new-model", USAGE), null);
    assert.equal(estimateCostUsd("gpt-image-2.6-flare", undefined), null);
  });
});

describe("AI gateway with OpenAI", () => {
  const task = { id: "4abc", attempt: 1, deferral: 2 };

  function gateway(fetchFn: FetchLike, timeoutMs = 10_000) {
    const calls: string[] = [];
    const limiter = {
      acquire: async () => (calls.push("acquire"), "token"),
      release: async () => void calls.push("release"),
      pause: async (seconds: number) => void calls.push(`pause ${seconds}s`),
    };
    const config = testConfig({
      ai: {
        provider: "openai",
        openai: {
          model: "gpt-image-2.6-flare",
          quality: "low",
          generationQuality: "medium",
          size: "1024x1536",
          moderation: "auto",
        },
        maxConcurrency: 5,
        maxPerMinute: 60,
        timeoutMs,
      },
    });
    const log = new FakeAiCallLog();
    const openai = new OpenAiImages({ apiKey: "sk-test", baseUrl: "https://x/v1" }, fetchFn);
    return { ai: new AiGateway(limiter as never, config, log as never, openai), calls, log };
  }

  const photos = async () => [
    { view: CatalogView.Front, image: await testPng(3000, 2000) },
    { view: CatalogView.Worn, image: await testPng(200, 400, "blue") },
  ];

  it("sends the photos with the versioned prompt and records tokens, cost and timing", async () => {
    const b64 = await webpBase64();
    const { fetchFn, requests } = fakeFetch(() =>
      json(200, { created: 1, data: [{ b64_json: b64 }], usage: USAGE }, { "x-request-id": "r1" }),
    );
    const { ai, calls, log } = gateway(fetchFn);
    const image = await ai.prepareGarment(
      task,
      await photos(),
      testPromptGarment(CatalogAudience.Women),
    );

    assert.deepEqual(image, Buffer.from(b64, "base64"));
    assert.deepEqual(calls, ["acquire", "release"]);

    const form = requests[0].init.body as FormData;
    const sent = form.getAll("image[]") as File[];
    assert.deepEqual(
      sent.map((file) => [file.name, file.type]),
      [
        ["front.jpg", "image/jpeg"],
        ["worn.jpg", "image/jpeg"],
      ],
    );
    const big = await sharp(Buffer.from(await sent[0].arrayBuffer())).metadata();
    assert.equal(big.width, 1024, "large photos are scaled down before sending");
    assert.match(
      String(form.get("prompt")),
      /Image 1: the garment from the front\. Image 2: the garment worn/,
    );
    const prompt = String(form.get("prompt"));
    assert.match(
      prompt,
      /one women's hoodie for an online clothing catalog\. Its fabric is plush teddy fleece/,
    );
    assert.match(prompt, /The item is ONLY this hoodie\./);
    assert.match(prompt, /worn by an adult woman .* plain black straight trousers/);
    assert.match(
      prompt,
      /Its main color is charcoal grey \(close to #3C3C3E\): match this exact shade/,
    );
    assert.match(prompt, /never invent letters or words/);
    assert.match(prompt, /no jewelry, watch, bag/);
    assert.equal(form.get("size"), CATALOG_SHEET_SIZE, "three panels side by side: landscape");

    const [record] = log.records;
    assert.equal(record.status, "succeeded");
    assert.equal(record.referenceType, "catalog_item");
    assert.equal(record.referenceId, "4abc");
    assert.equal(record.deferral, 2);
    assert.equal(record.provider, "openai");
    assert.equal(record.model, "gpt-image-2.6-flare");
    assert.equal(record.promptVersion, CATALOG_PROMPT_VERSION);
    assert.equal(record.requestId, "r1");
    assert.equal(record.inputImages, 2);
    assert.equal(record.inputTokens, 1500);
    assert.equal(record.inputImageTokens, 1300);
    assert.equal(record.outputImageTokens, 1000);
    assert.equal(record.totalTokens, 2500);
    assert.equal(record.costUsd, 0.0414);
    assert.equal(record.price?.imageOutput, 30);
    assert.equal(record.outputBytes, image.length);
    assert.ok(record.durationMs >= 0);
    assert.ok(record.finishedAt >= record.startedAt);
    const request = record.request as { prompt: string; quality: string; images: unknown[] };
    assert.equal(request.quality, "low");
    assert.match(request.prompt, /ghost mannequin/);
    assert.deepEqual(Object.keys(request.images[0] as object), [
      "name",
      "type",
      "bytes",
      "width",
      "height",
    ]);
  });

  it("records a 429, pauses every worker for Retry-After and defers the job", async () => {
    const { fetchFn } = fakeFetch(() =>
      json(
        429,
        { error: { message: "Rate limit", code: "rate_limit_exceeded" } },
        { "retry-after": "12" },
      ),
    );
    const { ai, calls, log } = gateway(fetchFn);
    await assert.rejects(
      ai.prepareGarment(task, await photos(), testPromptGarment(CatalogAudience.Men)),
      AiUnavailableError,
    );
    assert.deepEqual(calls, ["acquire", "pause 12s", "release"]);
    assert.equal(log.records[0].status, "rate_limited");
    assert.equal(log.records[0].httpStatus, 429);
    assert.equal(log.records[0].costUsd, null);
  });

  it("sends step 2 every input with its role, at the generation quality, in portrait", async () => {
    const b64 = await webpBase64();
    const { fetchFn, requests } = fakeFetch(() =>
      json(200, { created: 1, data: [{ b64_json: b64 }], usage: USAGE }),
    );
    const { ai, log } = gateway(fetchFn);
    const png = await testPng();
    await ai.generateLook(
      task,
      { garment: [png, png, png], model: [png, png, png], pose: png, background: png },
      {
        garment: testPromptGarment(CatalogAudience.Women),
        garmentImages: "panels",
        model: { gender: ModelGender.Female, hasHijab: true },
        pose: PoseName.FullBody,
        background: BackgroundName.Outdoor,
      },
    );

    const form = requests[0].init.body as FormData;
    assert.equal(form.getAll("image[]").length, 8);
    assert.equal(form.get("size"), GENERATION_SIZE);
    assert.equal(form.get("quality"), "medium", "step 2 has its own quality");
    const prompt = String(form.get("prompt"));
    assert.match(prompt, /Image 3: the hoodie worn by a faceless figure/);
    assert.match(prompt, /Images 4–6: the model/);
    assert.match(prompt, /Image 7: the pose reference\. Image 8: the background\./);
    assert.match(prompt, /Its main color is charcoal grey/);
    assert.match(prompt, /headscarf \(hijab\) exactly as in her photos/);
    assert.match(prompt, /a full-body shot/);
    assert.match(prompt, /remove any earrings/);
    assert.match(prompt, /Copy the body pose of image 7 exactly/);
    assert.match(prompt, /the images are right/);
    assert.equal(log.records[0].promptVersion, GENERATION_PROMPT_VERSION);
    assert.equal(log.records[0].referenceType, "generation");
  });

  it("base-edit sends the base photo first, then the garment and the background", async () => {
    const b64 = await webpBase64();
    const { fetchFn, requests } = fakeFetch(() =>
      json(200, { created: 1, data: [{ b64_json: b64 }], usage: USAGE }),
    );
    const { ai, log } = gateway(fetchFn);
    const base = await testPng(800, 1200, "green");
    const png = await testPng();
    await ai.editLook(
      task,
      { base, garment: [png, png], background: png },
      {
        garment: testPromptGarment(CatalogAudience.Women),
        garmentImages: "panels",
        model: { gender: ModelGender.Female, hasHijab: true },
        pose: PoseName.FullBody,
        background: BackgroundName.Outdoor,
      },
    );

    const form = requests[0].init.body as FormData;
    const images = form.getAll("image[]") as File[];
    assert.deepEqual(
      images.map((image) => image.name),
      ["model-pose.jpg", "garment-1.jpg", "garment-2.jpg", "background.jpg"],
    );
    assert.equal(form.get("size"), GENERATION_SIZE);
    assert.equal(form.get("quality"), "medium");
    assert.equal(form.get("input_fidelity"), null, "gpt-image-2 refuses it");
    const prompt = String(form.get("prompt"));
    assert.match(prompt, /Image 1: the person, the authority for identity/);
    assert.match(prompt, /Image 2: the hoodie from the front\. Image 3: the hoodie worn/);
    assert.match(prompt, /Image 4: the new background/);
    assert.match(prompt, /THE ITEM, from images 2–3/);
    assert.match(prompt, /the headscarf \(hijab\) exactly as it is/);
    assert.match(prompt, /Its main color is charcoal grey/);

    const [record] = log.records;
    assert.equal(record.promptVersion, BASE_EDIT_PROMPT_VERSION);
    assert.equal(record.inputImages, 4);
    const sent = (record.request as { images: { name: string; width: number; height: number }[] })
      .images;
    assert.deepEqual(
      { name: sent[0].name, width: sent[0].width, height: sent[0].height },
      { name: "model-pose.jpg", width: 683, height: 1024 },
      "each image's size is recorded, after scaling to 1024 px",
    );
  });

  it("base-edit names a whole sheet as image 2 and the background as image 3", () => {
    const prompt = baseEditPrompt({
      garment: testPromptGarment(CatalogAudience.Men),
      garmentImages: "sheet",
      model: { gender: ModelGender.Male, hasHijab: null },
      pose: PoseName.UpperBody,
      background: BackgroundName.Studio,
    });
    assert.match(prompt, /Image 2: a reference sheet of the hoodie/);
    assert.match(prompt, /Image 3: the new background/);
    assert.match(prompt, /a waist-up shot/);
    assert.doesNotMatch(prompt, /headscarf/);
  });

  it("names a whole sheet as one image, and no headscarf without one", () => {
    const prompt = generationPrompt({
      garment: testPromptGarment(CatalogAudience.Men),
      garmentImages: "sheet",
      model: { gender: ModelGender.Male, hasHijab: null },
      pose: PoseName.UpperBody,
      background: BackgroundName.Studio,
    });
    assert.match(prompt, /Image 1: a reference sheet of the hoodie/);
    assert.match(prompt, /Images 2–4: the model/);
    assert.match(prompt, /a man wearing one men's hoodie/);
    assert.doesNotMatch(prompt, /headscarf/);
  });

  it("fails the row when the photos are refused, and records why", async () => {
    const { fetchFn } = fakeFetch(() =>
      json(400, {
        error: {
          message: "Your request was rejected by the safety system",
          type: "image_generation_user_error",
          code: "moderation_blocked",
        },
      }),
    );
    const { ai, log } = gateway(fetchFn);
    await assert.rejects(
      ai.prepareGarment(task, await photos(), testPromptGarment(CatalogAudience.Girls)),
      (error: unknown) =>
        !(error instanceof AiUnavailableError) && /safety system refused/.test(String(error)),
    );
    assert.equal(log.records[0].status, "moderation_blocked");
    assert.equal(log.records[0].errorType, "image_generation_user_error");
  });

  it("aborts the request after AI_TIMEOUT_MS and records the timeout", async () => {
    let aborted = false;
    const { fetchFn } = fakeFetch(
      (init) =>
        new Promise<Response>((_, reject) => {
          init.signal?.addEventListener("abort", () => {
            aborted = true;
            reject(init.signal?.reason);
          });
        }),
    );
    const { ai, log } = gateway(fetchFn, 50);
    await assert.rejects(
      ai.prepareGarment(task, await photos(), testPromptGarment(CatalogAudience.Boys)),
      /timed out/,
    );
    assert.ok(aborted, "the HTTP request itself is cancelled");
    assert.equal(log.records[0].status, "timed_out");
  });
});
