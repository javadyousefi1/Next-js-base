import { ApiPropertyOptional } from "@nestjs/swagger";
import { IsEnum, IsOptional } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";
import { PoseName } from "../../../entities/pose.entity";

export class CreatePoseDto {
  @IsEnum(PoseName)
  name: PoseName;
}

export class ListPosesDto extends PaginationDto {
  @ApiPropertyOptional({ enum: PoseName })
  @IsOptional()
  @IsEnum(PoseName)
  name?: PoseName;
}
