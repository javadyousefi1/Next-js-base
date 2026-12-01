import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { CreateGenerationDto } from "./dto/create-generation.dto";
import { ListGenerationsDto } from "./dto/list-generations.dto";
import { GenerationService } from "./generation.service";

@ApiTags("Generations")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/generations")
export class GenerationController {
  constructor(private readonly generations: GenerationService) {}

  @Post()
  @ApiOperation({
    summary: "Request a picture of a model wearing a catalog garment",
    description:
      "The catalog item must be completed. Returns at once with status `queued`; poll the detail route for the result.",
  })
  create(@CurrentUser("id") ownerId: string, @Body() dto: CreateGenerationDto) {
    return this.generations.create(ownerId, dto);
  }

  @Get()
  list(@CurrentUser("id") ownerId: string, @Query() query: ListGenerationsDto) {
    return this.generations.list(ownerId, query);
  }

  @Get(":id")
  detail(@CurrentUser("id") ownerId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.generations.detail(ownerId, id);
  }
}
