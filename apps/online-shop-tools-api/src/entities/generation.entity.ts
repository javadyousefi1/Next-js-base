import { Check, Column, Entity, Index, JoinColumn, ManyToOne, PrimaryColumn } from "typeorm";

import { JobRow } from "../jobs/job-row";
import { Background } from "./background.entity";
import { CatalogItem } from "./catalog-item.entity";
import { Model } from "./model.entity";
import { Pose } from "./pose.entity";
import { User } from "./user.entity";

/** Storage keys of every input, copied when the request was made. */
export interface GenerationInputs {
  /** The catalog item's prepared garment image (step 1 result: the reference sheet). */
  garmentKey: string;
  /** The sheet's panels, cut by step 1. Absent for items made before the cut: the sheet is used. */
  garmentPanelKeys?: { front: string; back: string; worn: string };
  modelKeys: { front: string; left: string; right: string };
  poseKey: string;
  backgroundKey: string;
  /** The model's base photo in the pose (`model_poses`): only with the `base-edit` strategy. */
  modelPoseKey?: string;
}

/**
 * How the picture is made. `full-generation`: drawn from every input (the garment, the
 * model's three photos, the pose and the background). `base-edit`: the model's base photo in
 * the pose, with only the clothes and the background changed (fewer inputs, the person kept).
 */
export const GENERATION_STRATEGIES = ["full-generation", "base-edit"] as const;
export type GenerationStrategy = (typeof GENERATION_STRATEGIES)[number];

/**
 * A seller's request for one final picture (step 2): a model wearing one of their
 * catalog garments, in a pose, on a background. The inputs are copied at request
 * time, so later changes to a model, pose or background never alter old results.
 */
@Entity("generations")
@Check("generations_status_check", `status IN ('queued', 'retrying', 'completed', 'failed')`)
@Check("generations_attempt_check", "attempt > 0")
@Check("generations_strategy_check", `strategy IN ('full-generation', 'base-edit')`)
@Check("generations_recovery_count_check", "recovery_count >= 0")
// Declared in the migration: one has descending columns, one is partial.
@Index("generations_owner_created_idx", { synchronize: false })
@Index("generations_pending_enqueued_idx", { synchronize: false })
export class Generation extends JobRow {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "generations_pkey" })
  id: string;

  @Column({ name: "owner_id", type: "uuid" })
  ownerId: string;

  @ManyToOne(() => User, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "owner_id", foreignKeyConstraintName: "generations_owner_id_fkey" })
  owner?: User;

  @Column({ name: "catalog_id", type: "uuid" })
  catalogId: string;

  @ManyToOne(() => CatalogItem, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "catalog_id", foreignKeyConstraintName: "generations_catalog_id_fkey" })
  catalog?: CatalogItem;

  @Column({ name: "model_id", type: "uuid" })
  modelId: string;

  @ManyToOne(() => Model, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "model_id", foreignKeyConstraintName: "generations_model_id_fkey" })
  model?: Model;

  @Column({ name: "pose_id", type: "uuid" })
  poseId: string;

  @ManyToOne(() => Pose, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "pose_id", foreignKeyConstraintName: "generations_pose_id_fkey" })
  pose?: Pose;

  @Column({ name: "background_id", type: "uuid" })
  backgroundId: string;

  @ManyToOne(() => Background, { onDelete: "RESTRICT" })
  @JoinColumn({ name: "background_id", foreignKeyConstraintName: "generations_background_id_fkey" })
  background?: Background;

  @Column({ type: "jsonb" })
  inputs: GenerationInputs;

  @Column({ type: "varchar", length: 20, default: "full-generation" })
  strategy: GenerationStrategy;
}
