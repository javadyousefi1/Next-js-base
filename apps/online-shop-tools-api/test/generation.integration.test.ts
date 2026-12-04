import "reflect-metadata";
import * as assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { after, before, beforeEach, describe, it } from "node:test";

import { Logger } from "@nestjs/common";

import sharp = require("sharp");
import { DataSource } from "typeorm";

import { AiCall } from "../src/entities/ai-call.entity";
import { Background, BackgroundName } from "../src/entities/background.entity";
import { CatalogItem } from "../src/entities/catalog-item.entity";
import { Generation } from "../src/entities/generation.entity";
import { ModelPose } from "../src/entities/model-pose.entity";
import { Model, ModelGender } from "../src/entities/model.entity";
import { Pose, PoseName } from "../src/entities/pose.entity";
import { AiUsageService } from "../src/modules/ai-usage/ai-usage.service";
import { CatalogAudience } from "../src/modules/catalog/catalog.types";
import { generationJobs } from "../src/modules/generation/generation-job";
import { GenerationProcessor } from "../src/modules/generation/generation-processor.service";
import { GenerationService } from "../src/modules/generation/generation.service";
import { ModelPoseService } from "../src/modules/model-pose/model-pose.service";
import {
  FakeAiCallLog,
  FakeStorage,
  insertUser,
  fileBytes,
  zipNames,
  openTestDatabase,
  skipWithoutTestDatabase,
  testAi,
  testConfig,
  testPng,
} from "./support/test-env";

Logger.overrideLogger(false);

describe("generations (PostgreSQL)", { skip: skipWithoutTestDatabase }, () => {
  let db: DataSource;
  let storage: FakeStorage;
  let service: GenerationService;
  let processor: GenerationProcessor;
  let aiLog: FakeAiCallLog;
  let sellerId: string;
  let png: Buffer;

  before(async () => {
    db = await openTestDatabase();
    png = await testPng();
  });

  after(() => db?.destroy());

  beforeEach(async () => {
    await db.query(
      "TRUNCATE outbox_events, generations, model_poses, catalog_images, catalog_items, models, pose, background, users CASCADE",
    );
    await db.query(`UPDATE settings SET value = '10' WHERE key = 'credits.generationCost'`);
    sellerId = await insertUser(db, "09120000001");
    storage = new FakeStorage();
    service = new GenerationService(
      db,
      db.getRepository(Generation),
      db.getRepository(CatalogItem),
      db.getRepository(Model),
      db.getRepository(Pose),
      db.getRepository(Background),
      db.getRepository(ModelPose),
      storage as never,
      new AiUsageService(db.getRepository(AiCall)),
    );
    aiLog = new FakeAiCallLog();
    processor = new GenerationProcessor(db, storage as never, testAi(testConfig(), aiLog));
  });

  /** Stores an image object and returns its key. */
  function stored(key: string, image = png): string {
    storage.objects.set(key, image);
    return key;
  }

  async function catalogItem(ownerId = sellerId, status = "completed"): Promise<string> {
    const id = randomUUID();
    await db.getRepository(CatalogItem).insert({
      id,
      ownerId,
      audience: CatalogAudience.Women,
      garmentType: "hoodie",
      material: "teddy",
      color: "charcoal",
      status: status as never,
      resultKey: status === "completed" ? stored(`catalog/${id}/result.webp`) : null,
    });
    return id;
  }

  async function model(creatorId: string | null = null): Promise<string> {
    const id = randomUUID();
    await db.getRepository(Model).insert({
      id,
      name: "Sara",
      gender: ModelGender.Female,
      hasHijab: true,
      creatorId,
      frontKey: stored(`models/${id}/front`),
      leftKey: stored(`models/${id}/left`),
      rightKey: stored(`models/${id}/right`),
    });
    return id;
  }

  async function pose(): Promise<string> {
    const id = randomUUID();
    await db
      .getRepository(Pose)
      .insert({ id, name: PoseName.FullBody, imageKey: stored(`poses/${id}/image`) });
    return id;
  }

  async function background(): Promise<string> {
    const id = randomUUID();
    await db.getRepository(Background).insert({
      id,
      name: BackgroundName.Studio,
      imageKey: stored(`backgrounds/${id}/image`, await testPng(200, 100, "#88c")),
    });
    return id;
  }

  async function choices() {
    return {
      catalogId: await catalogItem(),
      modelId: await model(),
      poseId: await pose(),
      backgroundId: await background(),
    };
  }

  const balance = async (userId = sellerId) =>
    (await db.query("SELECT balance FROM wallets WHERE user_id = $1", [userId]))[0].balance;

  const jobsFor = (id: string) =>
    db.query("SELECT payload FROM outbox_events WHERE payload->>'id' = $1", [id]);

  it("saves a request with one job and the inputs' image keys, then generates the picture", async () => {
    const dto = await choices();
    const created = await service.create(sellerId, dto);
    assert.equal(created.status, "queued");
    assert.equal(created.resultUrl, null);

    const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
    assert.deepEqual(row.inputs, {
      garmentKey: `catalog/${dto.catalogId}/result.webp`,
      modelKeys: {
        front: `models/${dto.modelId}/front`,
        left: `models/${dto.modelId}/left`,
        right: `models/${dto.modelId}/right`,
      },
      poseKey: `poses/${dto.poseId}/image`,
      backgroundKey: `backgrounds/${dto.backgroundId}/image`,
    });
    const jobs = await jobsFor(created.id);
    assert.equal(jobs.length, 1);

    await processor.process(jobs[0].payload);
    const detail = await service.detail(sellerId, created.id);
    assert.equal(detail.status, "completed");
    assert.equal(detail.resultUrl, `signed:generations/${created.id}/result.webp`);
    const picture = await sharp(
      storage.objects.get(`generations/${created.id}/result.webp`),
    ).metadata();
    assert.equal(picture.format, "webp");
    assert.equal(picture.width, 1536);
  });

  it("refuses choices the seller cannot use", async () => {
    const dto = await choices();
    const strangerId = await insertUser(db, "09120000009");

    await assert.rejects(
      service.create(sellerId, { ...dto, catalogId: await catalogItem(strangerId) }),
      {
        message: "Catalog item not found",
      },
    );
    await assert.rejects(service.create(sellerId, { ...dto, modelId: await model(strangerId) }), {
      message: "Model not found",
    });
    await assert.rejects(service.create(sellerId, { ...dto, poseId: randomUUID() }), {
      message: "Pose not found",
    });
    await assert.rejects(service.create(sellerId, { ...dto, backgroundId: randomUUID() }), {
      message: "Background not found",
    });
    await assert.rejects(
      service.create(sellerId, { ...dto, catalogId: await catalogItem(sellerId, "queued") }),
      {
        message: "The catalog item is not ready yet",
      },
    );
    assert.equal(await db.getRepository(Generation).count(), 0);
  });

  it("accepts the seller's own private model", async () => {
    const dto = { ...(await choices()), modelId: await model(sellerId) };
    assert.equal((await service.create(sellerId, dto)).status, "queued");
  });

  it("keeps the inputs it was created with when a model's photo changes later", async () => {
    const dto = await choices();
    const created = await service.create(sellerId, dto);
    await db.getRepository(Model).update(dto.modelId, { frontKey: "models/replaced/front" });

    const [job] = await jobsFor(created.id);
    await processor.process(job.payload);
    const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
    assert.equal(row.status, "completed");
    assert.equal(row.inputs.modelKeys.front, `models/${dto.modelId}/front`);
  });

  it("lists only the seller's generations, newest first, optionally for one catalog item", async () => {
    const dto = await choices();
    const otherItem = await catalogItem();
    const first = await service.create(sellerId, dto);
    const second = await service.create(sellerId, { ...dto, catalogId: otherItem });

    const all = await service.list(sellerId, { page: 1, limit: 20 });
    assert.deepEqual(
      all.data.map(({ id }) => id),
      [second.id, first.id],
    );
    const forItem = await service.list(sellerId, { page: 1, limit: 20, catalogId: dto.catalogId });
    assert.deepEqual(
      forItem.data.map(({ id }) => id),
      [first.id],
    );

    const strangerId = await insertUser(db, "09120000009");
    assert.equal((await service.list(strangerId, { page: 1, limit: 20 })).total, 0);
    await assert.rejects(service.detail(strangerId, first.id), /not found/);

    const admin = await service.adminList({ page: 1, limit: 20 });
    assert.equal(admin.total, 2);
    assert.deepEqual(
      admin.data.map(({ ownerId }) => ownerId),
      [sellerId, sellerId],
    );
    assert.deepEqual(
      (await service.adminList({ page: 1, limit: 20, ownerId: strangerId })).data,
      [],
    );
  });

  it("fails a generation whose input is missing at once, and refunds its credits", async () => {
    const created = await service.create(sellerId, await choices());
    assert.equal(created.creditsCharged, 10);
    assert.equal(await balance(), 990);
    storage.objects.clear();
    await processor.process({ id: created.id, attempt: 1, deferral: 0 });

    const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
    assert.equal(row.status, "failed");
    assert.equal(row.attempt, 1);
    assert.ok(row.failureReason);
    assert.equal(await balance(), 1000, "refunded");
    assert.equal((await service.detail(sellerId, created.id)).resultUrl, null);
    // A late duplicate delivery changes nothing, and the refund is never repeated.
    await processor.process({ id: created.id, attempt: 1, deferral: 0 });
    assert.equal(await balance(), 1000);
  });

  it("refuses a request it cannot pay for, and saves nothing", async () => {
    const dto = await choices();
    await db.query("UPDATE wallets SET balance = 9 WHERE user_id = $1", [sellerId]);
    await assert.rejects(service.create(sellerId, dto), { status: 402 });
    assert.equal(await db.getRepository(Generation).count(), 0);
    assert.equal(await balance(), 9);
  });

  it("charges the cost of the moment and refunds that amount after a price change", async () => {
    const created = await service.create(sellerId, await choices());
    await db.query(`UPDATE settings SET value = '25' WHERE key = 'credits.generationCost'`);
    await db.query("UPDATE generations SET created_at = now() - interval '2 hours'");
    assert.equal(await generationJobs.expireOverdue(db, 60), 1);

    const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
    assert.equal(row.status, "failed");
    assert.match(row.failureReason, /60 minutes/);
    assert.equal(await balance(), 1000);
  });

  it("lets the admin test for free with any seller's item and model, using the sheet's panels", async () => {
    const adminId = await insertUser(db, "09120000077", 0);
    const dto = { ...(await choices()), modelId: await model(sellerId) };
    for (const view of ["front", "back", "worn"]) {
      stored(`catalog/${dto.catalogId}/panels/${view}.webp`);
    }
    await assert.rejects(service.create(adminId, dto), { status: 404 }, "not as a seller");

    const created = await service.create(adminId, dto, { test: true });
    assert.equal(created.creditsCharged, 0);
    assert.equal(await balance(adminId), 0);
    const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
    assert.deepEqual(row.inputs.garmentPanelKeys, {
      front: `catalog/${dto.catalogId}/panels/front.webp`,
      back: `catalog/${dto.catalogId}/panels/back.webp`,
      worn: `catalog/${dto.catalogId}/panels/worn.webp`,
    });

    await processor.process((await jobsFor(created.id))[0].payload);
    const detail = await service.adminDetail(created.id);
    assert.equal(detail.status, "completed");
    assert.equal(detail.ownerId, adminId);
    assert.equal(detail.aiCalls, 0, "the test gateway records nowhere");
    const archive = await fileBytes(await service.adminArchive(created.id));
    assert.deepEqual(zipNames(archive).sort(), [
      "background.png",
      "catalog/catalog-sheet.png",
      "catalog/panels/back.png",
      "catalog/panels/front.png",
      "catalog/panels/worn.png",
      "model/front.png",
      "model/left.png",
      "model/right.png",
      "pose.png",
      "result.webp",
    ]);
  });

  describe("base-edit strategy", () => {
    function modelPoses() {
      return new ModelPoseService(
        db.getRepository(ModelPose),
        db.getRepository(Model),
        db.getRepository(Pose),
        storage as never,
        testConfig({ publicBaseUrl: "http://api" }),
      );
    }

    it("refuses a base-edit test until the model has a base photo in the pose", async () => {
      const adminId = await insertUser(db, "09120000077", 0);
      const dto = { ...(await choices()), strategy: "base-edit" as const };
      await assert.rejects(service.create(adminId, dto, { test: true }), {
        status: 409,
        message: "This model has no base photo in this pose yet",
      });
      assert.equal(await db.getRepository(Generation).count(), 0);
    });

    it("sends the base photo first, the front and worn panels, then the background", async () => {
      const adminId = await insertUser(db, "09120000077", 0);
      const dto = { ...(await choices()), modelId: await model(sellerId) };
      for (const view of ["front", "back", "worn"]) {
        stored(`catalog/${dto.catalogId}/panels/${view}.webp`);
      }
      const base = await modelPoses().upload(
        { modelId: dto.modelId, poseId: dto.poseId },
        { buffer: await testPng(40, 60) },
      );

      const created = await service.create(
        adminId,
        { ...dto, strategy: "base-edit" },
        { test: true },
      );
      assert.equal(created.strategy, "base-edit");
      const row = await db.getRepository(Generation).findOneByOrFail({ id: created.id });
      const { imageKey } = await db.getRepository(ModelPose).findOneByOrFail({ id: base.id });
      assert.equal(row.inputs.modelPoseKey, imageKey);

      await processor.process((await jobsFor(created.id))[0].payload);
      assert.equal((await service.adminDetail(created.id)).status, "completed");
      const [call] = aiLog.records;
      assert.equal(call.operation, "generation.base-edit");
      assert.equal(call.inputImages, 4, "base, front panel, worn panel, background");

      const archive = await fileBytes(await service.adminArchive(created.id));
      assert.ok(zipNames(archive).includes("model-pose.png"));
    });

    it("keeps full-generation as every seller's strategy", async () => {
      const created = await service.create(sellerId, await choices());
      assert.equal(created.strategy, "full-generation");
      await processor.process((await jobsFor(created.id))[0].payload);
      assert.equal(aiLog.records[0].operation, "generation.look");
      assert.equal(aiLog.records[0].inputImages, 6, "sheet, three model photos, pose, background");
    });

    it("keeps one base photo per model and pose: a new upload replaces its photo", async () => {
      const [modelId, poseId] = [await model(), await pose()];
      const first = await modelPoses().upload(
        { modelId, poseId },
        { buffer: await testPng(40, 60) },
      );
      const { imageKey: firstKey } = await db
        .getRepository(ModelPose)
        .findOneByOrFail({ id: first.id });
      assert.equal(first.imageUrl, `http://api/admin/model-poses/${first.id}/image`);

      const second = await modelPoses().upload(
        { modelId, poseId },
        { buffer: await testPng(40, 80) },
      );
      assert.equal(second.id, first.id);
      const { imageKey } = await db.getRepository(ModelPose).findOneByOrFail({ id: first.id });
      assert.notEqual(imageKey, firstKey);
      assert.ok(storage.objects.has(firstKey), "older generations may still use the old photo");
      assert.equal(await db.getRepository(ModelPose).count(), 1);

      const list = await modelPoses().list({ page: 1, limit: 20, modelId });
      assert.equal(list.total, 1);
      assert.equal(list.data[0].poseName, PoseName.FullBody);
      assert.equal(
        (await modelPoses().list({ page: 1, limit: 20, poseId: randomUUID() })).total,
        0,
      );

      await modelPoses().remove(first.id);
      assert.equal(await db.getRepository(ModelPose).count(), 0);
      assert.ok(storage.objects.has(imageKey));
      await assert.rejects(modelPoses().remove(first.id), { status: 404 });
    });

    it("refuses a landscape or broken photo and an unknown model or pose", async () => {
      const [modelId, poseId] = [await model(), await pose()];
      await assert.rejects(
        modelPoses().upload({ modelId, poseId }, { buffer: await testPng(60, 40) }),
        { status: 400, message: /portrait/ },
      );
      await assert.rejects(
        modelPoses().upload({ modelId, poseId }, { buffer: Buffer.from("not an image") }),
        { status: 400 },
      );
      const portrait = { buffer: await testPng(40, 60) };
      await assert.rejects(modelPoses().upload({ modelId: randomUUID(), poseId }, portrait), {
        message: "Model not found",
      });
      await assert.rejects(modelPoses().upload({ modelId, poseId: randomUUID() }, portrait), {
        message: "Pose not found",
      });
      assert.equal(await db.getRepository(ModelPose).count(), 0);
    });
  });
});
