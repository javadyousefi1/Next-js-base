import { buffer } from "node:stream/consumers";

import { ConfigService } from "@nestjs/config";
import { MigrationInterface, QueryRunner } from "typeorm";

import { imageType } from "../../common/helpers/image-type";
import { minioConfig } from "../../config/minio.config";
import { MODEL_ANGLES, ModelAngle } from "../../modules/model/model-image";
import { StorageService } from "../../services/storage/storage.service";

const storage = () => new StorageService(new ConfigService({ minio: minioConfig() }));

export class MoveModelPhotosToMinio1749470054000 implements MigrationInterface {
  async up(queryRunner: QueryRunner): Promise<void> {
    // Stabilize the source rows while allowing reads during the MinIO copy.
    await queryRunner.query('LOCK TABLE "models" IN SHARE MODE');

    const objects = storage();
    let after: string | null = null;
    for (;;) {
      const [row]: ({ id: string } & Record<ModelAngle, Buffer>)[] = await queryRunner.query(
        'SELECT "id", "front", "left", "right" FROM "models" WHERE ($1::uuid IS NULL OR "id" > $1) ORDER BY "id" LIMIT 1',
        [after],
      );
      if (!row) break;

      for (const angle of MODEL_ANGLES) {
        const key = `models/${row.id}/${angle}`;
        await objects.upload(key, row[angle], imageType(row[angle]) ?? "application/octet-stream");
      }
      after = row.id;
    }

    await queryRunner.query(`
      ALTER TABLE "models"
      ADD COLUMN "frontKey" varchar(255),
      ADD COLUMN "leftKey" varchar(255),
      ADD COLUMN "rightKey" varchar(255)
    `);

    await queryRunner.query(`
      UPDATE "models" SET
        "frontKey" = 'models/' || "id" || '/front',
        "leftKey" = 'models/' || "id" || '/left',
        "rightKey" = 'models/' || "id" || '/right'
    `);

    await queryRunner.query(`
      ALTER TABLE "models"
      ALTER COLUMN "frontKey" SET NOT NULL,
      ALTER COLUMN "leftKey" SET NOT NULL,
      ALTER COLUMN "rightKey" SET NOT NULL,
      DROP COLUMN "front", DROP COLUMN "left", DROP COLUMN "right"
    `);
  }

  async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query('LOCK TABLE "models" IN SHARE MODE');
    await queryRunner.query(`
      CREATE TEMP TABLE "model_photo_restore" (
        "id" uuid PRIMARY KEY, "front" bytea, "left" bytea, "right" bytea
      ) ON COMMIT DROP
    `);

    const objects = storage();
    let after: string | null = null;
    for (;;) {
      const [row]: ({ id: string } & Record<`${ModelAngle}Key`, string>)[] =
        await queryRunner.query(
          'SELECT "id", "frontKey", "leftKey", "rightKey" FROM "models" WHERE ($1::uuid IS NULL OR "id" > $1) ORDER BY "id" LIMIT 1',
          [after],
        );
      if (!row) break;

      const photos = [];
      for (const angle of MODEL_ANGLES) {
        const image = await objects.download(row[`${angle}Key`]);
        photos.push(await buffer(image.stream));
      }
      await queryRunner.query(
        'INSERT INTO "model_photo_restore" ("front", "left", "right", "id") VALUES ($1, $2, $3, $4)',
        [...photos, row.id],
      );
      after = row.id;
    }

    await queryRunner.query(`
      ALTER TABLE "models"
      ADD COLUMN "front" bytea, ADD COLUMN "left" bytea, ADD COLUMN "right" bytea
    `);

    await queryRunner.query(`
      UPDATE "models" AS model
      SET "front" = restored."front", "left" = restored."left", "right" = restored."right"
      FROM "model_photo_restore" AS restored
      WHERE model."id" = restored."id"
    `);

    await queryRunner.query(`
      ALTER TABLE "models"
      ALTER COLUMN "front" SET NOT NULL,
      ALTER COLUMN "left" SET NOT NULL,
      ALTER COLUMN "right" SET NOT NULL,
      DROP COLUMN "frontKey", DROP COLUMN "leftKey", DROP COLUMN "rightKey"
    `);
  }
}
