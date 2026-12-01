import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UserRole } from "../../entities/user.entity";
import { AdminListGenerationsDto } from "./dto/admin-list-generations.dto";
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
}
