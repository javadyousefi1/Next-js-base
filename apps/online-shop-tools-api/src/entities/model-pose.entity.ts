import {
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryColumn,
  Unique,
  UpdateDateColumn,
} from "typeorm";

import { Model } from "./model.entity";
import { Pose } from "./pose.entity";

/**
 * A model's base photo in one pose: the person, already in that pose, uploaded by the admin.
 * The `base-edit` generation strategy only changes the clothes and the background of this
 * photo, so the face, hair, body and pose come from it instead of being redrawn every time.
 * One per model and pose. Who may use it follows the model (shared, or its creator's own).
 */
@Entity("model_poses")
@Unique("model_poses_model_pose_key", ["modelId", "poseId"])
export class ModelPose {
  @PrimaryColumn({ type: "uuid", primaryKeyConstraintName: "model_poses_pkey" })
  id: string;

  @Column({ name: "model_id", type: "uuid" })
  modelId: string;

  @ManyToOne(() => Model, { onDelete: "CASCADE" })
  @JoinColumn({ name: "model_id", foreignKeyConstraintName: "model_poses_model_id_fkey" })
  model?: Model;

  @Column({ name: "pose_id", type: "uuid" })
  poseId: string;

  @ManyToOne(() => Pose, { onDelete: "CASCADE" })
  @JoinColumn({ name: "pose_id", foreignKeyConstraintName: "model_poses_pose_id_fkey" })
  pose?: Pose;

  /**
   * A new key on every replacement (`model-poses/{id}/{uuid}`): generations copy the key at
   * request time, so replacing the photo never changes an older generation's inputs.
   */
  @Column({ name: "image_key", length: 255 })
  imageKey: string;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt: Date;
}
