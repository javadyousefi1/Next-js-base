import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from "typeorm";

import { User } from "./user.entity";

export enum ModelGender {
  Male = "male",
  Female = "female",
}

@Entity("models")
export class Model {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ length: 100 })
  name: string;

  @Column({ type: "enum", enum: ModelGender, enumName: "model_gender_enum", nullable: true })
  gender: ModelGender | null;

  @Column({ type: "boolean", nullable: true })
  hasHijab: boolean | null;

  @Index("IDX_models_creatorId")
  @Column({ type: "uuid", nullable: true })
  creatorId: string | null;

  @ManyToOne(() => User, { nullable: true, onDelete: "RESTRICT" })
  @JoinColumn({ name: "creatorId", foreignKeyConstraintName: "FK_models_creator" })
  creator: User | null;

  @Column({ type: "varchar", length: 255, select: false })
  frontKey: string;

  @Column({ type: "varchar", length: 255, select: false })
  leftKey: string;

  @Column({ type: "varchar", length: 255, select: false })
  rightKey: string;

  @CreateDateColumn()
  createdAt: Date;
}
