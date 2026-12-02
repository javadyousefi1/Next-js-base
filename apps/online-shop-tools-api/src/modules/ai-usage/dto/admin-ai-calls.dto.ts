import { ApiPropertyOptional, IntersectionType } from "@nestjs/swagger";
import { IsDateString, IsIn, IsOptional, IsString, IsUUID, MaxLength } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";
import { AI_CALL_STATUSES, AiCallStatus } from "../../../entities/ai-call.entity";

const REFERENCE_TYPES = ["catalog_item", "generation"] as const;
const PROVIDERS = ["openai", "stand-in"] as const;

/** Filters shared by the list and the summary. */
export class AiCallFiltersDto {
  @ApiPropertyOptional({ enum: REFERENCE_TYPES })
  @IsOptional()
  @IsIn(REFERENCE_TYPES)
  referenceType?: (typeof REFERENCE_TYPES)[number];

  @ApiPropertyOptional({ description: "One catalog item or generation" })
  @IsOptional()
  @IsUUID()
  referenceId?: string;

  @ApiPropertyOptional({ enum: AI_CALL_STATUSES })
  @IsOptional()
  @IsIn(AI_CALL_STATUSES)
  status?: AiCallStatus;

  @ApiPropertyOptional({ enum: PROVIDERS })
  @IsOptional()
  @IsIn(PROVIDERS)
  provider?: (typeof PROVIDERS)[number];

  @ApiPropertyOptional({ example: "gpt-image-2.6-flare" })
  @IsOptional()
  @IsString()
  @MaxLength(80)
  model?: string;

  @ApiPropertyOptional({ description: "Calls started at or after this time (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  from?: string;

  @ApiPropertyOptional({ description: "Calls started before this time (ISO 8601)" })
  @IsOptional()
  @IsDateString()
  to?: string;
}

/** A page of calls, with the same filters. */
export class AdminListAiCallsDto extends IntersectionType(PaginationDto, AiCallFiltersDto) {}
