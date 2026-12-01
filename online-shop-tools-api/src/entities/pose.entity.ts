import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

export enum PoseName {
  FullBody = "Full body",
  MidBody = "Mid body",
  UpperBody = "Upper body",
  LowerBody = "Lower body",
}

@Entity("pose")
export class Pose {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "enum", enum: PoseName, enumName: "pose_name_enum" })
  name: PoseName;

  @Column({ length: 255, select: false })
  imageKey: string;

  @CreateDateColumn()
  createdAt: Date;
}
