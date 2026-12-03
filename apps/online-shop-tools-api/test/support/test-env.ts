import { Readable } from "node:stream";

import sharp = require("sharp");
import { DataSource } from "typeorm";

import { AiCallRecord } from "../../src/ai/ai-call-log.service";
import { AiGateway } from "../../src/ai/ai-gateway.service";
import { OpenAiImages } from "../../src/ai/openai-images.client";
import { PromptGarment } from "../../src/ai/prompts";
import { databaseConfig } from "../../src/config/database.config";
import { ENTITIES } from "../../src/entities";
import { uploadRetry } from "../../src/jobs/produce-image";
import { CatalogAudience } from "../../src/modules/catalog/catalog.types";
import { CatalogGarment } from "../../src/modules/catalog/garment";

// Upload retries wait 13 s in production; tests must not.
uploadRetry.delaysMs = [0, 0];

/** Database tests truncate tables, so they refuse anything but a *_test database. */
export const testDatabase = process.env.TEST_DB_NAME;
export const skipWithoutTestDatabase = testDatabase?.endsWith("_test")
  ? false
  : "set TEST_DB_NAME to a PostgreSQL database whose name ends in _test";

export async function openTestDatabase(): Promise<DataSource> {
  const db = new DataSource({
    type: "postgres",
    ...databaseConfig(),
    database: testDatabase,
    entities: ENTITIES,
    migrations: [__dirname + "/../../src/database/migrations/*.ts"],
  });
  await db.initialize();
  await db.runMigrations();
  return db;
}

/** A ConfigService over plain settings, with the defaults the services need. */
export function testConfig(overrides: Record<string, unknown> = {}) {
  const settings: Record<string, unknown> = {
    catalogGrayscale: false,
    workerConcurrency: 10,
    fakeAi: { latencyMs: 0, injectFaults: false },
    ai: { maxConcurrency: 5, maxPerMinute: 60, timeoutMs: 10_000 },
    jobStaleMinutes: 30,
    jobMaxWaitMinutes: 60,
    jobReconcileIntervalSeconds: 300,
    ...overrides,
  };
  return {
    get: (key: string) => settings[key],
    getOrThrow: (key: string) => settings[key],
  } as never;
}

/** Collects the ai_calls records a gateway writes, instead of saving them. */
export class FakeAiCallLog {
  records: AiCallRecord[] = [];
  async record(call: AiCallRecord) {
    this.records.push(call);
  }
}

/** The real AI gateway (Sharp stand-ins) with a limiter that never blocks. */
export function testAi(config = testConfig(), log = new FakeAiCallLog()): AiGateway {
  const openLimiter = {
    acquire: async () => "token",
    release: async () => {},
    pause: async () => {},
  };
  return new AiGateway(openLimiter as never, config, log as never, unusedOpenAi());
}

/** An OpenAI client for gateways that must not call it. */
export function unusedOpenAi(): OpenAiImages {
  return new OpenAiImages({ apiKey: "", baseUrl: "http://openai.invalid" }, () => {
    throw new Error("OpenAI must not be called in this test");
  });
}

/** In-memory stand-in for MinIO. `mode` simulates outages. */
export class FakeStorage {
  objects = new Map<string, Buffer>();
  mode: "ok" | "down" | "uploadDown" = "ok";

  async download(key: string) {
    const object = await this.downloadBuffer(key);
    return { stream: Readable.from([object]), size: object.length, type: "image/png" };
  }
  async exists(key: string) {
    if (this.mode === "down") throw new Error("connect ECONNREFUSED");
    return this.objects.has(key);
  }
  async downloadBuffer(key: string) {
    if (this.mode === "down") throw new Error("connect ECONNREFUSED");
    const object = this.objects.get(key);
    if (!object) throw Object.assign(new Error("missing"), { code: "NotFound" });
    return object;
  }
  async upload(key: string, buffer: Buffer) {
    if (this.mode !== "ok") throw new Error("connect ECONNREFUSED");
    this.objects.set(key, buffer);
  }
  async uploadAll(objects: { key: string; buffer: Buffer }[]) {
    for (const { key, buffer } of objects) await this.upload(key, buffer);
  }
  async signedImageUrl(key: string) {
    return `signed:${key}`;
  }
}

/** A small solid PNG. */
/** A catalog item's garment fields: a teddy hoodie unless a test needs another audience. */
export function testGarment(audience = CatalogAudience.Women): CatalogGarment {
  return { audience, garmentType: "hoodie", material: "teddy", color: "charcoal" };
}

/** The same item as the prompt sees it: its color resolved from the seeded table. */
export function testPromptGarment(audience = CatalogAudience.Women): PromptGarment {
  return { ...testGarment(audience), color: { prompt: "charcoal grey", hex: "#3C3C3E" } };
}

export function testPng(width = 64, height = 32, background = "red"): Promise<Buffer> {
  return sharp({ create: { width, height, channels: 3, background } })
    .png()
    .toBuffer();
}

/** A verified user whose wallet holds `credits` (set directly, without a ledger entry). */
export async function insertUser(db: DataSource, phone: string, credits = 1000): Promise<string> {
  const [{ id }] = await db.query(
    `INSERT INTO users (phone, "isVerified") VALUES ($1, true) RETURNING id`,
    [phone],
  );
  await db.query("INSERT INTO wallets (user_id, balance) VALUES ($1, $2)", [id, credits]);
  return id;
}

/** The file names in a zip archive, read from its central directory. */
export function zipNames(zip: Buffer): string[] {
  const end = zip.lastIndexOf(Buffer.from([0x50, 0x4b, 0x05, 0x06]));
  const count = zip.readUInt16LE(end + 10);
  let at = zip.readUInt32LE(end + 16);
  const names: string[] = [];
  for (let index = 0; index < count; index++) {
    const nameLength = zip.readUInt16LE(at + 28);
    const extra = zip.readUInt16LE(at + 30) + zip.readUInt16LE(at + 32);
    names.push(zip.toString("utf8", at + 46, at + 46 + nameLength));
    at += 46 + nameLength + extra;
  }
  return names;
}

/** The bytes of a StreamableFile response. */
export async function fileBytes(file: { getStream(): NodeJS.ReadableStream }): Promise<Buffer> {
  const chunks: Buffer[] = [];
  for await (const chunk of file.getStream()) chunks.push(chunk as Buffer);
  return Buffer.concat(chunks);
}
