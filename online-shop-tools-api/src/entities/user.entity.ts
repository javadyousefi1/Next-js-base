import { ApiProperty } from "@nestjs/swagger";
import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  DeleteDateColumn,
  Index,
} from "typeorm";

export enum UserRole {
  ADMIN = "admin",
  USER = "user",
}

@Entity("users")
export class User {
  @ApiProperty({ example: "d290f1ee-6c54-4b01-90e6-d701748f0851", description: "UUID v4" })
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @ApiProperty({ example: "Ali", description: "First name", nullable: true })
  @Column({ nullable: true, length: 50 })
  firstName: string;

  @ApiProperty({ example: "Mohammadi", description: "Last name", nullable: true })
  @Column({ nullable: true, length: 50 })
  lastName: string;

  @ApiProperty({ example: "09128989900", description: "Iranian mobile number (unique)" })
  @Index("UQ_users_phone", { unique: true })
  @Column({ length: 11 })
  phone: string;

  @ApiProperty({ enum: UserRole, default: UserRole.USER, description: "User role" })
  @Column({ type: "enum", enum: UserRole, enumName: "user_role_enum", default: UserRole.USER })
  role: UserRole;

  @ApiProperty({
    description:
      "True once the phone number was confirmed with an OTP. Rows are created unverified as soon as an OTP is requested.",
  })
  @Index("IDX_users_isVerified")
  @Column({ default: false })
  isVerified: boolean;

  @ApiProperty({ nullable: true, description: "When the OTP was first entered correctly" })
  @Column({ type: "timestamptz", nullable: true })
  verifiedAt: Date | null;

  @ApiProperty({ nullable: true, description: "Last time an OTP was requested for this number" })
  @Column({ type: "timestamptz", nullable: true })
  lastOtpRequestedAt: Date | null;

  @ApiProperty({ description: "Account creation timestamp (first OTP request)" })
  @CreateDateColumn()
  createdAt: Date;

  @ApiProperty({ description: "Last update timestamp" })
  @UpdateDateColumn()
  updatedAt: Date;

  @DeleteDateColumn()
  deletedAt: Date;
}
