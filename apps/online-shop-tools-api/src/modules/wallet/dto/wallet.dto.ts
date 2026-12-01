import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { Type } from "class-transformer";
import {
  IsBoolean,
  IsInt,
  IsNotEmpty,
  IsOptional,
  IsString,
  IsUUID,
  Max,
  MaxLength,
  Min,
  NotEquals,
} from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";

const MAX_CREDITS = 1_000_000;

export class PurchaseDto {
  @ApiProperty({ description: "The credit package to buy" })
  @IsUUID()
  packageId: string;
}

export class VerifyPaymentDto {
  @ApiProperty({ description: "The `Authority` query parameter of ZarinPal's callback" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(64)
  authority: string;
}

export class CreateCreditPackageDto {
  @ApiProperty({ example: "Starter" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name: string;

  @ApiProperty({ example: 100 })
  @IsInt()
  @Min(1)
  @Max(MAX_CREDITS)
  credits: number;

  @ApiProperty({ example: 99000, description: "Price in Toman" })
  @IsInt()
  @Min(1000)
  @Max(100_000_000)
  priceToman: number;

  @ApiPropertyOptional({ default: true })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateCreditPackageDto {
  @ApiPropertyOptional()
  @IsOptional()
  @IsString()
  @IsNotEmpty()
  @MaxLength(100)
  name?: string;

  @ApiPropertyOptional()
  @IsOptional()
  @IsInt()
  @Min(1)
  @Max(MAX_CREDITS)
  credits?: number;

  @ApiPropertyOptional({ description: "Price in Toman" })
  @IsOptional()
  @IsInt()
  @Min(1000)
  @Max(100_000_000)
  priceToman?: number;

  @ApiPropertyOptional({ description: "Inactive packages cannot be bought" })
  @IsOptional()
  @IsBoolean()
  active?: boolean;
}

export class UpdateCreditSettingsDto {
  @ApiPropertyOptional({ description: "Credits one catalog item costs" })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CREDITS)
  catalogCost?: number;

  @ApiPropertyOptional({ description: "Credits one generation costs" })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CREDITS)
  generationCost?: number;

  @ApiPropertyOptional({ description: "Credits a new user gets on first sign-in" })
  @IsOptional()
  @IsInt()
  @Min(0)
  @Max(MAX_CREDITS)
  signupBonus?: number;
}

export class AdjustWalletDto {
  @ApiProperty({ example: 50, description: "Positive adds credits, negative takes them" })
  @IsInt()
  @NotEquals(0)
  @Min(-MAX_CREDITS)
  @Max(MAX_CREDITS)
  amount: number;

  @ApiProperty({ example: "Compensation for a failed upload" })
  @IsString()
  @IsNotEmpty()
  @MaxLength(500)
  note: string;
}

export class AdminListDto extends PaginationDto {
  @ApiPropertyOptional({ description: "Only this user's entries" })
  @IsOptional()
  @Type(() => String)
  @IsUUID()
  userId?: string;
}
