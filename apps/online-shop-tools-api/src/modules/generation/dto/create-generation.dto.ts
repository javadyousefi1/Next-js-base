import { ApiProperty, ApiPropertyOptional } from "@nestjs/swagger";
import { IsIn, IsOptional, IsUUID } from "class-validator";

import { GENERATION_STRATEGIES, GenerationStrategy } from "../../../entities/generation.entity";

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

/** The admin's free test may also pick the strategy, to compare the two on the same inputs. */
export class TestGenerationDto extends CreateGenerationDto {
  @ApiPropertyOptional({
    enum: GENERATION_STRATEGIES,
    default: "full-generation",
    description: "base-edit needs a base photo of the model in the pose (/admin/model-poses)",
  })
  @IsOptional()
  @IsIn(GENERATION_STRATEGIES)
  strategy?: GenerationStrategy;
}
