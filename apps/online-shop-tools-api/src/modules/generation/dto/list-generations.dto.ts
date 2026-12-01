import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsUUID } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";

export class ListGenerationsDto extends PaginationDto {
  @ApiPropertyOptional({ description: "Only generations of this catalog item" })
  @IsOptional()
  @IsUUID()
  catalogId?: string;
}
