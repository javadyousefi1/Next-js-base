import "reflect-metadata";
import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";

import { Logger } from "@nestjs/common";

import sharp = require("sharp");
import { DataSource } from "typeorm";

import { AiCallLog } from "../src/ai/ai-call-log.service";
import { AiCall } from "../src/entities/ai-call.entity";
import { CatalogImage } from "../src/entities/catalog-image.entity";
import { CatalogItem } from "../src/entities/catalog-item.entity";
import { Color } from "../src/entities/color.entity";
import { JobReconciler } from "../src/jobs/job-reconciler.service";
import {
  deletePublishedMessages,
  enqueueMessage,
  Message,
  publishDueMessages,
} from "../src/messaging/outbox";
import { AiUsageService } from "../src/modules/ai-usage/ai-usage.service";
import { catalogJobs } from "../src/modules/catalog/catalog-job";
import { CatalogProcessor } from "../src/modules/catalog/catalog-processor.service";
import { CatalogService } from "../src/modules/catalog/catalog.service";
import { CatalogAudience, CatalogView } from "../src/modules/catalog/catalog.types";
import { CatalogGarment } from "../src/modules/catalog/garment";
import { ColorService } from "../src/modules/color/color.service";
import {
  FakeStorage,
  insertUser,
  openTestDatabase,
  skipWithoutTestDatabase,
  testAi,
  testConfig,
  testGarment,
  fileBytes,
  zipNames,
  testPng,
} from "./support/test-env";

Logger.overrideLogger(false);

describe("catalog pipeline (PostgreSQL)", { skip: skipWithoutTestDatabase }, () => {
  let db: DataSource;
  let storage: FakeStorage;
  let processor: CatalogProcessor;
  let ownerId: string;
  let png: Buffer;

  const config = testConfig();

  before(async () => {
    db = await openTestDatabase();
    png = await testPng();
  });

  after(() => db?.destroy());

  beforeEach(async () => {
    await db.query(
      "TRUNCATE ai_calls, outbox_events, generations, catalog_images, catalog_items, users CASCADE",
    );
    ownerId = await insertUser(db, "09120000001");
    storage = new FakeStorage();
    processor = new CatalogProcessor(
      db,
      storage as never,
      testAi(config, new AiCallLog(db) as never),
    );
  });

  /** Inserts an item with the given views; `bytes` replaces every original's content. */
  async function addItem({
    views = [CatalogView.Front],
    withOriginals = true,
    bytes = png,
    garment = testGarment(),
  }: {
    views?: CatalogView[];
    withOriginals?: boolean;
    bytes?: Buffer;
    garment?: Partial<CatalogGarment>;
  } = {}) {
    const id = randomUUID();
    await db.getRepository(CatalogItem).insert({ id, ownerId, ...garment });
    for (const view of views) {
      const originalKey = `catalog/${id}/${view}/original`;
      await db
        .getRepository(CatalogImage)
        .insert({ id: randomUUID(), catalogId: id, view, originalKey });
      if (withOriginals) storage.objects.set(originalKey, bytes);
    }
    return id;
  }
  const item = (id: string) => db.getRepository(CatalogItem).findOneByOrFail({ id });
  const jobsFor = (id: string) =>
    db.query(
      `SELECT payload, round(extract(epoch FROM available_at - now())) AS wait
       FROM outbox_events WHERE payload->>'id' = $1 ORDER BY available_at`,
      [id],
    );

  it("generates one result from all of an item's photos", async () => {
    const id = await addItem({ views: [CatalogView.Front, CatalogView.Back, CatalogView.Worn] });
    await processor.process({ id: id, attempt: 1, deferral: 0 });

    const done = await item(id);
    assert.equal(done.status, "completed");
    assert.equal(done.resultKey, `catalog/${id}/result.webp`);
    const metadata = await sharp(storage.objects.get(done.resultKey)).metadata();
    assert.equal(metadata.format, "webp");
    assert.equal(metadata.width, 3 * 64, "the three photos side by side");
    for (const view of ["front", "back", "worn"]) {
      assert.ok(storage.objects.has(`catalog/${id}/panels/${view}.webp`), `${view} panel stored`);
    }
  });

  it("fails an item created before garment types, without calling the AI", async () => {
    const id = await addItem({ garment: { audience: CatalogAudience.Women } });
    await processor.process({ id, attempt: 1, deferral: 0 });

    const failed = await item(id);
    assert.equal(failed.status, "failed");
    assert.match(failed.failureReason ?? "", /no garment type/);
    const [{ count }] = await db.query(
      "SELECT count(*)::int AS count FROM ai_calls WHERE reference_id = $1",
      [id],
    );
    assert.equal(count, 0);
  });

  it("records every AI call of an item in ai_calls", async () => {
    const id = await addItem({ views: [CatalogView.Front, CatalogView.Back] });
    await processor.process({ id: id, attempt: 1, deferral: 0 });

    const calls = await db.getRepository(AiCall).findBy({ referenceId: id });
    assert.equal(calls.length, 1);
    const [call] = calls;
    assert.equal(call.referenceType, "catalog_item");
    assert.equal(call.status, "succeeded");
    assert.equal(call.provider, "stand-in");
    assert.equal(call.inputImages, 2);
    assert.ok(call.durationMs >= 0);
    assert.ok(call.outputBytes === null || call.outputBytes > 0);
  });

  it("keeps cost as a number and the JSON columns intact", async () => {
    const id = randomUUID();
    await new AiCallLog(db).record({
      referenceType: "catalog_item",
      referenceId: id,
      attempt: 1,
      deferral: 0,
      provider: "openai",
      operation: "images.edit",
      model: "gpt-image-2.6-flare",
      promptVersion: "catalog-v1",
      status: "succeeded",
      httpStatus: 200,
      errorType: null,
      errorCode: null,
      errorMessage: null,
      requestId: "req_1",
      limiterWaitMs: 5,
      startedAt: new Date(),
      finishedAt: new Date(),
      durationMs: 31_000,
      providerProcessingMs: 30_500,
      inputImages: 2,
      inputBytes: 1234,
      outputBytes: 999,
      inputTokens: 1500,
      inputTextTokens: 200,
      inputImageTokens: 1300,
      inputCachedTokens: 0,
      outputTokens: 1000,
      outputImageTokens: 1000,
      outputTextTokens: 0,
      totalTokens: 2500,
      costUsd: 0.0414,
      price: { textInput: 5, imageInput: 8, cachedInput: 2, imageOutput: 30, textOutput: 10 },
      request: { prompt: "p", quality: "medium" },
      response: { created: 1, usage: { total_tokens: 2500 } },
      responseHeaders: { "x-request-id": "req_1" },
    });
    const saved = await db.getRepository(AiCall).findOneByOrFail({ referenceId: id });
    assert.equal(saved.costUsd, 0.0414);
    assert.equal(saved.price?.imageOutput, 30);
    assert.deepEqual(saved.request, { prompt: "p", quality: "medium" });
    assert.deepEqual(saved.responseHeaders, { "x-request-id": "req_1" });
  });

  it("shows the admin each item's AI calls, cost and totals", async () => {
    const id = await addItem();
    await processor.process({ id: id, attempt: 1, deferral: 0 });
    const usage = new AiUsageService(db.getRepository(AiCall));
    const service = new CatalogService(db, db.getRepository(CatalogItem), storage as never, usage);

    const [row] = (await service.adminList({ page: 1, limit: 20 })).data;
    assert.equal(row.aiCalls, 1);
    assert.equal(row.aiCostUsd, 0, "the stand-in costs nothing");

    const calls = await usage.list({ page: 1, limit: 20, referenceId: id });
    assert.equal(calls.total, 1);
    assert.equal(calls.data[0].status, "succeeded");

    const summary = await usage.summary({ referenceType: "catalog_item" });
    assert.equal(summary.calls, 1);
    assert.equal(summary.succeeded, 1);
    assert.equal(summary.failed, 0);
    assert.deepEqual(summary.byStatus, [{ status: "succeeded", calls: 1 }]);
  });

  it("defers a storage outage without using an attempt", async () => {
    const id = await addItem();
    storage.mode = "down";
    await processor.process({ id: id, attempt: 1, deferral: 0 });
    storage.mode = "uploadDown";
    await processor.process({ id: id, attempt: 1, deferral: 1 });

    const jobs = await jobsFor(id);
    assert.deepEqual(
      jobs.map(({ payload, wait }) => [payload.attempt, payload.deferral, Number(wait)]),
      [
        [1, 1, 30],
        [1, 2, 60],
      ],
    );
    assert.equal((await item(id)).attempt, 1);

    storage.mode = "ok";
    await processor.process({ id: id, attempt: 1, deferral: 2 });
    assert.equal((await item(id)).status, "completed");
  });

  it("fails an item with a broken photo at once, with the reason", async () => {
    const id = await addItem({ bytes: Buffer.from("not an image") });
    await processor.process({ id: id, attempt: 1, deferral: 0 });
    const failed = await item(id);
    assert.equal(failed.status, "failed");
    assert.equal(failed.resultKey, null);
    assert.ok(failed.failureReason, "the reason is kept");
    assert.equal((await jobsFor(id)).length, 0, "no retry");
  });

  it("ignores stale and duplicate deliveries", async () => {
    const id = await addItem({ withOriginals: false });
    await processor.process({ id: id, attempt: 1, deferral: 0 });
    await processor.process({ id: id, attempt: 1, deferral: 0 });
    assert.equal((await item(id)).status, "failed");
    assert.equal((await jobsFor(id)).length, 0);

    const other = await addItem();
    await Promise.all([1, 2].map(() => processor.process({ id: other, attempt: 1, deferral: 0 })));
    assert.equal((await item(other)).status, "completed");
  });

  it("creates an item with one job, and shows it only to its owner", async () => {
    const service = new CatalogService(
      db,
      db.getRepository(CatalogItem),
      storage as never,
      new AiUsageService(db.getRepository(AiCall)),
    );
    const created = await service.create(ownerId, testGarment(CatalogAudience.Men), {
      worn: [{ buffer: png }],
      front: [{ buffer: png }],
    });
    assert.equal(created.status, "queued");
    assert.deepEqual(created.color, {
      key: "charcoal",
      name: "ذغالی",
      hex: "#3C3C3E",
      family: "neutral",
    });
    await assert.rejects(
      service.create(
        ownerId,
        { ...testGarment(), color: "no_such_color" },
        { front: [{ buffer: png }] },
      ),
      { status: 400 },
    );
    const colors = await new ColorService(db.getRepository(Color)).list();
    assert.equal(colors[0].key, "white", "seeded, in display order");
    assert.ok(colors.length >= 40);
    assert.equal(created.resultUrl, null);
    assert.deepEqual(
      created.images.map(({ view }) => view),
      ["front", "worn"],
    );
    const jobs = await jobsFor(created.id);
    assert.equal(jobs.length, 1, "one job for the whole item");

    await processor.process(jobs[0].payload);
    const detail = await service.detail(ownerId, created.id);
    assert.equal(detail.status, "completed");
    assert.equal(detail.resultUrl, `signed:catalog/${created.id}/result.webp`);
    const archive = await fileBytes(await service.adminArchive(created.id));
    assert.deepEqual(zipNames(archive).sort(), [
      "catalog-sheet.webp",
      "panels/back.webp",
      "panels/front.webp",
      "panels/worn.webp",
      "photos/front.png",
      "photos/worn.png",
    ]);
    assert.deepEqual(detail.panels, {
      front: `signed:catalog/${created.id}/panels/front.webp`,
      back: `signed:catalog/${created.id}/panels/back.webp`,
      worn: `signed:catalog/${created.id}/panels/worn.webp`,
    });
    assert.deepEqual(
      detail.images.map(({ originalUrl }) => originalUrl),
      [`signed:catalog/${created.id}/front/original`, `signed:catalog/${created.id}/worn/original`],
    );

    await service.create(ownerId, testGarment(CatalogAudience.Girls), { back: [{ buffer: png }] });
    const page = await service.list(ownerId, { page: 1, limit: 1 });
    assert.equal(page.data.length, 1);
    assert.equal(page.total, 2);
    assert.equal(page.totalPages, 2);

    const strangerId = await insertUser(db, "09120000009");
    await assert.rejects(service.detail(strangerId, created.id), /not found/);
    assert.equal((await service.list(strangerId, { page: 1, limit: 20 })).total, 0);
  });

  it("lets the admin test the catalog step for free and follow the item", async () => {
    const service = new CatalogService(
      db,
      db.getRepository(CatalogItem),
      storage as never,
      new AiUsageService(db.getRepository(AiCall)),
    );
    const broke = await insertUser(db, "09120000077", 0);
    const created = await service.create(
      broke,
      testGarment(CatalogAudience.Women),
      { front: [{ buffer: png }] },
      { free: true },
    );
    assert.equal(created.creditsCharged, 0);
    const [{ count }] = await db.query(
      "SELECT count(*)::int AS count FROM wallet_transactions WHERE reference_id = $1",
      [created.id],
    );
    assert.equal(count, 0, "nothing charged");

    await processor.process({ id: created.id, attempt: 1, deferral: 0 });
    const detail = await service.adminDetail(created.id);
    assert.equal(detail.status, "completed");
    assert.equal(detail.ownerPhone, "09120000077");
    assert.equal(detail.aiCalls, 1);
    assert.ok(detail.resultUrl);
    await assert.rejects(service.adminDetail(randomUUID()), /not found/);
  });

  it("lets the admin list every seller's items, filtered by status or owner", async () => {
    const service = new CatalogService(
      db,
      db.getRepository(CatalogItem),
      storage as never,
      new AiUsageService(db.getRepository(AiCall)),
    );
    const mine = await service.create(ownerId, testGarment(CatalogAudience.Men), {
      front: [{ buffer: png }],
    });
    const strangerId = await insertUser(db, "09120000009");
    await service.create(strangerId, testGarment(CatalogAudience.Women), {
      front: [{ buffer: png }],
    });

    const all = await service.adminList({ page: 1, limit: 20 });
    assert.equal(all.total, 2);
    assert.deepEqual(all.data.map((item) => item.ownerId).sort(), [ownerId, strangerId].sort());

    const onlyMine = await service.adminList({ page: 1, limit: 20, ownerId });
    assert.deepEqual(
      onlyMine.data.map((item) => item.id),
      [mine.id],
    );
    assert.equal((await service.adminList({ page: 1, limit: 20, status: "completed" })).total, 0);
  });

  it("has no result link before the item completes", async () => {
    const service = new CatalogService(
      db,
      db.getRepository(CatalogItem),
      storage as never,
      new AiUsageService(db.getRepository(AiCall)),
    );
    const id = await addItem();
    const detail = await service.detail(ownerId, id);
    assert.equal(detail.status, "queued");
    assert.equal(detail.resultUrl, null);
  });

  it("re-enqueues only lost items and stops after three recoveries", async () => {
    const lost = await addItem();
    const recent = await addItem();
    const waiting = await addItem();
    const hopeless = await addItem();
    await db.query(
      "UPDATE catalog_items SET enqueued_at = now() - interval '2 hours' WHERE id = ANY($1)",
      [[lost, waiting, hopeless]],
    );
    await db.query("UPDATE catalog_items SET recovery_count = 3 WHERE id = $1", [hopeless]);
    await catalogJobs.enqueue(db.manager, { id: waiting, attempt: 1 });

    assert.equal(await catalogJobs.recoverLost(db, 30), 2);
    assert.equal((await item(lost)).recoveryCount, 1);
    assert.equal((await item(recent)).recoveryCount, 0);
    assert.equal((await item(waiting)).recoveryCount, 0, "it still has an unpublished job");
    assert.equal((await item(hopeless)).status, "failed");
    assert.equal(await catalogJobs.recoverLost(db, 30), 0);
    assert.equal((await jobsFor(lost)).length, 1);
  });

  it("checks a queue for lost jobs only while it has no ready messages", async () => {
    let ready: number | undefined;
    const reconciler = new JobReconciler(db, { readyMessages: async () => ready } as never, config);
    reconciler.register(catalogJobs);
    const lost = await addItem();
    await db.query("UPDATE catalog_items SET enqueued_at = now() - interval '2 hours'");
    const reconcileAll = () =>
      (reconciler as never as { reconcileAll(): Promise<void> }).reconcileAll();

    for (ready of [5, undefined]) {
      await reconcileAll();
      assert.equal((await item(lost)).recoveryCount, 0, `waits while ready=${ready}`);
    }
    ready = 0;
    await reconcileAll();
    assert.equal((await item(lost)).recoveryCount, 1);
  });

  describe("outbox", () => {
    /** Records published messages; destinations listed in `refuse` fail like a broker error. */
    const fakePublisher = (refuse: string[] = []) => {
      const sent: { destination: string; body: Message }[] = [];
      return {
        sent,
        publish: async (message: Message) => {
          await new Promise((resolve) => setTimeout(resolve, 1));
          if (refuse.includes(message.destination)) throw new Error("broker refused");
          sent.push({ destination: message.destination, body: message });
        },
      };
    };
    const enqueue = (destination: string, payload: unknown, delaySeconds = 0) =>
      enqueueMessage(db.manager, destination, payload, { source: "test", delaySeconds });
    const unpublished = async () =>
      (await db.query("SELECT count(*)::int AS n FROM outbox_events WHERE published_at IS NULL"))[0]
        .n;

    it("publishes due messages for every destination and skips delayed ones", async () => {
      await enqueue("a.v1", { n: 1 });
      await enqueue("b.v1", { n: 2 });
      await enqueue("a.v1", { n: 3 }, 60);
      const publisher = fakePublisher();
      assert.equal(await publishDueMessages(db, publisher.publish), 2);
      assert.deepEqual(
        publisher.sent.map(({ destination, body }) => [destination, body.payload]),
        [
          ["a.v1", { n: 1 }],
          ["b.v1", { n: 2 }],
        ],
      );
      assert.equal(await unpublished(), 1);
    });

    it("marks only confirmed messages published when some fail", async () => {
      await enqueue("ok.v1", {});
      await enqueue("down.v1", {});
      await assert.rejects(publishDueMessages(db, fakePublisher(["down.v1"]).publish), /refused/);
      const rows = await db.query(
        "SELECT destination, published_at IS NOT NULL AS published FROM outbox_events ORDER BY destination",
      );
      assert.deepEqual(
        rows.map((row) => [row.destination, row.published]),
        [
          ["down.v1", false],
          ["ok.v1", true],
        ],
      );
    });

    it("never publishes a message twice when relays run side by side", async () => {
      await db.query(
        `INSERT INTO outbox_events (id, source, destination, payload)
         SELECT gen_random_uuid(), 'test', 'bulk.v1', jsonb_build_object('n', n)
         FROM generate_series(1, 450) AS n`,
      );
      const publishers = [fakePublisher(), fakePublisher(), fakePublisher()];
      await Promise.all(publishers.map((publisher) => publishDueMessages(db, publisher.publish)));
      const ids = publishers.flatMap(({ sent }) => sent.map(({ body }) => body.id));
      assert.equal(ids.length, 450);
      assert.equal(new Set(ids).size, 450);
      assert.equal(await unpublished(), 0);
    });

    it("deletes only published messages older than the retention period", async () => {
      await db.query(
        `INSERT INTO outbox_events (id, source, destination, payload, published_at)
         SELECT gen_random_uuid(), 'test', 'old.v1', '{}', now() - interval '8 days'
         FROM generate_series(1, 1500)`,
      );
      await enqueue("recent.v1", {});
      await db.query(
        "UPDATE outbox_events SET published_at = now() WHERE destination = 'recent.v1'",
      );
      await enqueue("pending.v1", {});
      assert.equal(await deletePublishedMessages(db, 7), 1500);
      assert.equal((await db.query("SELECT count(*)::int AS n FROM outbox_events"))[0].n, 2);
    });
  });
});
