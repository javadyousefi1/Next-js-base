import { Readable } from "node:stream";

import sharp = require("sharp");
import { DataSource } from "typeorm";

import { AiGateway } from "../../src/ai/ai-gateway.service";
import { databaseConfig } from "../../src/config/database.config";
import { ENTITIES } from "../../src/entities";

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

/** The real AI gateway (Sharp stand-ins) with a limiter that never blocks. */
export function testAi(config = testConfig()): AiGateway {
  const openLimiter = {
    acquire: async () => "token",
    release: async () => {},
    pause: async () => {},
  };
  return new AiGateway(openLimiter as never, config);
}

/** In-memory stand-in for MinIO. `mode` simulates outages. */
export class FakeStorage {
  objects = new Map<string, Buffer>();
  mode: "ok" | "down" | "uploadDown" = "ok";

  async download(key: string) {
    const object = await this.downloadBuffer(key);
    return { stream: Readable.from([object]), size: object.length, type: "image/png" };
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
