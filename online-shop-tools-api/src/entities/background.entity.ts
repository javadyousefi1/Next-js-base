import { Column, CreateDateColumn, Entity, PrimaryGeneratedColumn } from "typeorm";

export enum BackgroundName {
  Studio = "Studio",
  Indoor = "Indoor",
  Outdoor = "Outdoor",
}

@Entity("background")
export class Background {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column({ type: "enum", enum: BackgroundName, enumName: "background_name_enum" })
  name: BackgroundName;

  @Column({ length: 255, select: false })
  imageKey: string;

  @CreateDateColumn()
  createdAt: Date;
}
