import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsIn, IsOptional, IsString, MaxLength } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";
import { UserRole } from "../../../entities/user.entity";

export class GetUsersDto extends PaginationDto {
  @ApiPropertyOptional({ enum: ["verified", "unverified"], description: "OTP verification state" })
  @IsOptional()
  @IsIn(["verified", "unverified"])
  verification?: "verified" | "unverified";

  @ApiPropertyOptional({ enum: UserRole })
  @IsOptional()
  @IsEnum(UserRole)
  role?: UserRole;

  @ApiPropertyOptional({ description: "Phone or name, substring match" })
  @IsOptional()
  @IsString()
  @MaxLength(50)
  search?: string;
}
