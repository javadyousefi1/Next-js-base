import { ApiProperty } from "@nestjs/swagger";
import { IsUUID } from "class-validator";

export class CreateGenerationDto {
  @ApiProperty({ description: "A completed item from the seller's own catalog" })
  @IsUUID()
  catalogId: string;

  @ApiProperty({ description: "A shared model, or one the seller created" })
  @IsUUID()
  modelId: string;

  @ApiProperty()
  @IsUUID()
  poseId: string;

  @ApiProperty()
  @IsUUID()
  backgroundId: string;
}
