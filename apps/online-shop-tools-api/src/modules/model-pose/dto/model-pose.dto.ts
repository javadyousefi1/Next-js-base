import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsOptional, IsUUID } from "class-validator";

import { PaginationDto } from "../../../common/dto/pagination.dto";

export class UploadModelPoseDto {
  @ApiProperty({ description: "Any model (shared or a seller's own)" })
  @IsUUID()
  modelId: string;

  @ApiProperty()
  @IsUUID()
  poseId: string;
}

export class ListModelPosesDto extends PaginationDto {
  @ApiPropertyOptional({ description: "Only this model's base photos" })
  @IsOptional()
  @IsUUID()
  modelId?: string;

  @ApiPropertyOptional({ description: "Only this pose's base photos" })
  @IsOptional()
  @IsUUID()
  poseId?: string;
}
