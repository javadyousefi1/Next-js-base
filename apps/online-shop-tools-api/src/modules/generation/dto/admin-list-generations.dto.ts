import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsUUID } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";

const STATUSES = ["queued", "retrying", "completed", "failed"] as const;

export class AdminListGenerationsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: STATUSES })
  @IsOptional()
  @IsIn(STATUSES)
  status?: (typeof STATUSES)[number];

  @ApiPropertyOptional({ description: "Only this seller's generations" })
  @IsOptional()
  @IsUUID()
  ownerId?: string;
}
