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
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UserRole } from "../../entities/user.entity";
import { AdminListGenerationsDto } from "./dto/admin-list-generations.dto";
import { TestGenerationDto } from "./dto/create-generation.dto";
import { GenerationService } from "./generation.service";

@ApiTags("Admin: generations")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin/generations")
export class AdminGenerationController {
  constructor(private readonly generations: GenerationService) {}

  @Get()
  @ApiOperation({ summary: "Every seller's generation requests, newest first" })
  list(@Query() query: AdminListGenerationsDto) {
    return this.generations.adminList(query);
  }

  /**
   * The admin tries step 2 from the panel: a normal generation owned by the admin,
   * processed by the real worker and AI, but free. Any seller's completed catalog item
   * and any model may be used, with either strategy.
   */
  @Post("test")
  @ApiOperation({ summary: "Test the final picture step, without credits" })
  test(@CurrentUser("id") adminId: string, @Body() dto: TestGenerationDto) {
    return this.generations.create(adminId, dto, { test: true });
  }

  @Get(":id/download")
  @ApiOperation({
    summary: "A zip of everything the generation used and made (inputs, picture, prompt)",
  })
  download(@Param("id", ParseUUIDPipe) id: string) {
    return this.generations.adminArchive(id);
  }

  @Get(":id")
  @ApiOperation({ summary: "One generation of any seller, with its AI totals" })
  detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.generations.adminDetail(id);
  }
}
