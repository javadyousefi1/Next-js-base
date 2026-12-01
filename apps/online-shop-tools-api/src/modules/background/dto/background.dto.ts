import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";
import { BackgroundName } from "../../../entities/background.entity";

export class CreateBackgroundDto {
  @IsEnum(BackgroundName)
  name: BackgroundName;
}

export class ListBackgroundsDto extends PaginationDto {
  @ApiPropertyOptional({ enum: BackgroundName })
  @IsOptional()
  @IsEnum(BackgroundName)
  name?: BackgroundName;
}
