import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { describe, it } from "node:test";

import { Logger } from "@nestjs/common";

import { AiGateway, simulatedFault } from "../src/ai/ai-gateway.service";
import { AiUnavailableError } from "../src/ai/ai-limiter.service";
import { isDatabaseOutage, isTransientDatabaseError } from "../src/common/helpers/database-errors";
import { produceImage, uploadRetry } from "../src/jobs/produce-image";
import { deferralDelaySeconds } from "../src/jobs/row-jobs";
import sharp = require("sharp");

import { zipFiles } from "../src/common/helpers/zip";
import { catalogJobs } from "../src/modules/catalog/catalog-job";
import { splitSheet } from "../src/modules/catalog/catalog-sheet";
import { CatalogAudience, CatalogView } from "../src/modules/catalog/catalog.types";
import {
  FakeAiCallLog,
  FakeStorage,
  testConfig,
  testPromptGarment,
  zipNames,
  testPng,
  unusedOpenAi,
} from "./support/test-env";

Logger.overrideLogger(false);

describe("job messages", () => {
  const id = randomUUID();

  it("accepts a valid payload and fills in a missing deferral", () => {
    assert.deepEqual(catalogJobs.parse({ id, attempt: 2 }), { id, attempt: 2, deferral: 0 });
    assert.deepEqual(catalogJobs.parse({ id, attempt: 1, deferral: 3 }), {
      id,
      attempt: 1,
      deferral: 3,
    });
  });

  it("rejects malformed payloads", () => {
    assert.equal(catalogJobs.parse({ id, attempt: 1, deferral: -1 }), undefined);
    assert.equal(catalogJobs.parse({ id, attempt: 9 }), undefined);
    assert.equal(catalogJobs.parse({ id: "nope", attempt: 1 }), undefined);
    assert.equal(catalogJobs.parse({ catalogId: id, attempt: 1 }), undefined, "old payload shape");
    assert.equal(catalogJobs.parse(null), undefined);
  });

  it("doubles deferrals from 30 s up to 10 minutes", () => {
    assert.deepEqual(
      [0, 1, 2, 3, 4, 5, 50].map(deferralDelaySeconds),
      [30, 60, 120, 240, 480, 600, 600],
    );
  });
});

describe("database error classification", () => {
  it("treats connection failures as outages", () => {
    assert.ok(isDatabaseOutage(Object.assign(new Error("x"), { code: "ECONNREFUSED" })));
    assert.ok(isDatabaseOutage({ driverError: { code: "57P01" } }));
    assert.ok(isDatabaseOutage(new Error("Connection terminated unexpectedly")));
    assert.ok(
      isDatabaseOutage(new Error("Client has encountered a connection error and is not queryable")),
    );
    assert.ok(!isDatabaseOutage(new TypeError("bug")));
  });

  it("treats deadlocks and serialization failures as transient", () => {
    assert.ok(isTransientDatabaseError({ code: "40P01" }));
    assert.ok(!isTransientDatabaseError({ code: "23505" }));
  });
});

describe("producing an image", () => {
  uploadRetry.delaysMs = [0, 0];
  const job = (generate: (inputs: Buffer[]) => Promise<Buffer>) => ({
    inputKeys: ["in"],
    resultKey: "out",
    generate,
  });

  it("stores the result and reports success", async () => {
    const storage = new FakeStorage();
    storage.objects.set("in", Buffer.from("x"));
    const outcome = await produceImage(
      storage as never,
      job(async () => Buffer.from("result")),
    );
    assert.deepEqual(outcome, { result: "succeeded", resultKey: "out" });
    assert.equal(storage.objects.get("out")?.toString(), "result");
  });

  it("does not call the AI again when an earlier delivery already stored the result", async () => {
    const storage = new FakeStorage();
    storage.objects.set("out", Buffer.from("paid for already"));
    let calls = 0;
    const outcome = await produceImage(
      storage as never,
      job(async () => (calls++, Buffer.from("again"))),
    );
    assert.deepEqual(outcome, { result: "succeeded", resultKey: "out" });
    assert.equal(calls, 0);
    assert.equal(storage.objects.get("out")?.toString(), "paid for already");
  });

  it("retries a failed upload in place, so a paid image is not generated twice", async () => {
    const storage = new FakeStorage();
    storage.objects.set("in", Buffer.from("x"));
    const upload = storage.upload.bind(storage);
    let failures = 2;
    storage.upload = async (key: string, buffer: Buffer) => {
      if (failures-- > 0) throw new Error("connect ECONNREFUSED");
      return upload(key, buffer);
    };
    const outcome = await produceImage(
      storage as never,
      job(async () => Buffer.from("result")),
    );
    assert.deepEqual(outcome, { result: "succeeded", resultKey: "out" });
  });

  it("fails on a missing input, defers on a storage or AI outage, fails on a generation error", async () => {
    const storage = new FakeStorage();
    const ok = async () => Buffer.from("result");
    assert.equal((await produceImage(storage as never, job(ok))).result, "failed", "missing input");

    storage.objects.set("in", Buffer.from("x"));
    storage.mode = "down";
    assert.equal(
      (await produceImage(storage as never, job(ok))).result,
      "deferred",
      "storage down",
    );

    storage.mode = "uploadDown";
    assert.equal((await produceImage(storage as never, job(ok))).result, "deferred", "upload down");

    storage.mode = "ok";
    const unavailable = async () => Promise.reject(new AiUnavailableError("busy"));
    assert.equal(
      (await produceImage(storage as never, job(unavailable))).result,
      "deferred",
      "AI busy",
    );
    const broken = async () => Promise.reject(new Error("refused"));
    assert.equal((await produceImage(storage as never, job(broken))).result, "failed", "AI error");
  });

  it("stores derived images before the result, and fails when deriving them fails", async () => {
    const storage = new FakeStorage();
    storage.objects.set("in", Buffer.from("x"));
    const order: string[] = [];
    const upload = storage.upload.bind(storage);
    storage.upload = async (key: string, buffer: Buffer) => (order.push(key), upload(key, buffer));
    const outcome = await produceImage(storage as never, {
      ...job(async () => Buffer.from("result")),
      derived: async (result) => [{ key: "part", image: Buffer.from(`part of ${result}`) }],
    });
    assert.deepEqual(outcome, { result: "succeeded", resultKey: "out" });
    assert.deepEqual(order, ["part", "out"], "the result last: its presence means all are stored");
    assert.equal(storage.objects.get("part")?.toString(), "part of result");

    const fresh = new FakeStorage();
    fresh.objects.set("in", Buffer.from("x"));
    const failed = await produceImage(fresh as never, {
      ...job(async () => Buffer.from("result")),
      derived: async () => Promise.reject(new Error("unreadable image")),
    });
    assert.equal(failed.result, "failed");
    assert.equal(fresh.objects.has("out"), false);
  });
});

describe("cutting the catalog sheet", () => {
  /** A white sheet with dark blocks at the given column ranges ([from, to), full height). */
  function sheet(width: number, blocks: [number, number][], height = 40): Promise<Buffer> {
    const pixels = Buffer.alloc(width * height, 255);
    for (let y = 0; y < height; y++) {
      for (const [from, to] of blocks) pixels.fill(40, y * width + from, y * width + to);
    }
    return sharp(pixels, { raw: { width, height, channels: 1 } })
      .png()
      .toBuffer();
  }
  const widths = async (panels: Record<string, Buffer>) =>
    Promise.all(
      [panels.front, panels.back, panels.worn].map(async (p) => (await sharp(p).metadata()).width),
    );

  it("cuts in the middle of the white gaps, even when they are not at exact thirds", async () => {
    // Gaps at columns 80–109 (middle 95) and 200–229 (middle 215).
    const split = await splitSheet(
      await sheet(300, [
        [0, 80],
        [110, 200],
        [230, 300],
      ]),
    );
    assert.equal(split.method, "gaps");
    assert.deepEqual(await widths(split.panels), [95, 120, 85]);
    assert.equal((await sharp(split.panels.front).metadata()).format, "webp");
  });

  it("falls back to exact thirds when a gap is missing", async () => {
    const split = await splitSheet(
      await sheet(300, [
        [0, 80],
        [110, 300],
      ]),
    );
    assert.equal(split.method, "thirds");
    assert.deepEqual(await widths(split.panels), [100, 100, 100]);
  });
});

describe("AI gateway", () => {
  const task = (id: string, attempt = 1, deferral = 0) => ({ id, attempt, deferral });
  const front = (image: Buffer) => ({ view: CatalogView.Front, image });

  it("decides test faults from the row ID", () => {
    assert.equal(simulatedFault(task("0abc", 4)), "this row always fails");
    assert.equal(simulatedFault(task("1abc", 1)), "the first attempt fails");
    assert.equal(simulatedFault(task("2abc", 2)), undefined);
    assert.equal(simulatedFault(task("3abc", 1, 0)), "rate limited");
    assert.equal(simulatedFault(task("3abc", 1, 1)), undefined);
    assert.equal(simulatedFault(task("4abc", 1)), undefined);
  });

  /** A gateway with fault injection on and a limiter that records its calls. */
  function gateway(overrides: Record<string, unknown> = {}) {
    const calls: string[] = [];
    const limiter = {
      acquire: async () => (calls.push("acquire"), "token"),
      release: async () => void calls.push("release"),
      pause: async (seconds: number) => void calls.push(`pause ${seconds}s`),
    };
    const config = testConfig({ fakeAi: { latencyMs: 0, injectFaults: true }, ...overrides });
    const log = new FakeAiCallLog();
    return {
      ai: new AiGateway(limiter as never, config, log as never, unusedOpenAi()),
      calls,
      log,
    };
  }

  it("holds a limiter slot for every call and releases it, even when the call fails", async () => {
    const { ai, calls, log } = gateway();
    const photo = await testPng();
    await ai.prepareGarment(task("4abc"), [front(photo)], testPromptGarment(CatalogAudience.Women));
    await assert.rejects(
      ai.prepareGarment(task("0abc"), [front(photo)], testPromptGarment(CatalogAudience.Women)),
      /Injected fault/,
    );
    assert.deepEqual(calls, ["acquire", "release", "acquire", "release"]);
    assert.deepEqual(
      log.records.map(({ referenceId, provider, status }) => [referenceId, provider, status]),
      [
        ["4abc", "stand-in", "succeeded"],
        ["0abc", "stand-in", "error"],
      ],
      "every call is recorded, failed ones too",
    );
  });

  it("turns a 429 into a shared pause and a deferral", async () => {
    const { ai, calls } = gateway();
    await assert.rejects(
      ai.prepareGarment(
        task("3abc"),
        [front(await testPng())],
        testPromptGarment(CatalogAudience.Women),
      ),
      AiUnavailableError,
    );
    assert.deepEqual(calls, ["acquire", "pause 5s", "release"]);
  });

  it("cuts off a call that takes too long", async () => {
    const { ai } = gateway({
      fakeAi: { latencyMs: 0, injectFaults: false },
      ai: { maxConcurrency: 5, maxPerMinute: 60, timeoutMs: 1 },
    });
    const big = await testPng(4000, 3000);
    await assert.rejects(
      ai.prepareGarment(
        task("4abc"),
        [front(big), front(big), front(big)],
        testPromptGarment(CatalogAudience.Women),
      ),
      /timed out/,
    );
  });
});

describe("zip archives", () => {
  it("stores each file under its UTF-8 name, with its size and CRC", () => {
    const zip = zipFiles([
      { name: "عکس/front.jpg", data: Buffer.from("front") },
      { name: "prompt.txt", data: Buffer.from("") },
    ]);
    assert.deepEqual(zipNames(zip), ["عکس/front.jpg", "prompt.txt"]);
    assert.equal(zip.readUInt32LE(0), 0x04034b50, "starts with a local file header");
    assert.equal(zip.readUInt32LE(18), 5, "the first file's size");
    assert.equal(zip.readUInt32LE(14), 0xfefb62f6, "the first file's CRC-32");
  });
});
