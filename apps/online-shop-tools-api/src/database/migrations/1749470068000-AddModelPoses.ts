import { MigrationInterface, QueryRunner } from "typeorm";

/**
 * Base photos of a model in a pose (`model_poses`), and each generation's strategy:
 * `full-generation` (the picture drawn from every input, as before) or `base-edit` (the
 * model's base photo with only the clothes and the background changed).
 */
export class AddModelPoses1749470068000 implements MigrationInterface {
  async up(db: QueryRunner): Promise<void> {
    await db.query(`
      CREATE TABLE model_poses (
        id uuid NOT NULL,
        model_id uuid NOT NULL,
        pose_id uuid NOT NULL,
        image_key varchar(255) NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now(),
        updated_at timestamptz NOT NULL DEFAULT now(),
        CONSTRAINT model_poses_pkey PRIMARY KEY (id),
        CONSTRAINT model_poses_model_pose_key UNIQUE (model_id, pose_id),
        CONSTRAINT model_poses_model_id_fkey FOREIGN KEY (model_id) REFERENCES models (id)
          ON DELETE CASCADE,
        CONSTRAINT model_poses_pose_id_fkey FOREIGN KEY (pose_id) REFERENCES pose (id)
          ON DELETE CASCADE
      )
    `);
    await db.query("CREATE INDEX model_poses_pose_id_idx ON model_poses (pose_id)");
    await db.query(`
      ALTER TABLE generations
        ADD COLUMN strategy varchar(20) NOT NULL DEFAULT 'full-generation',
        ADD CONSTRAINT generations_strategy_check
          CHECK (strategy IN ('full-generation', 'base-edit'))
    `);
  }

  async down(db: QueryRunner): Promise<void> {
    await db.query(
      "ALTER TABLE generations DROP CONSTRAINT generations_strategy_check, DROP COLUMN strategy",
    );
    await db.query("DROP TABLE model_poses");
  }
}
