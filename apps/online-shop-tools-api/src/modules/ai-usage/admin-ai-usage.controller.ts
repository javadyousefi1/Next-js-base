import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UserRole } from "../../entities/user.entity";
import { AiUsageService } from "./ai-usage.service";
import { AdminListAiCallsDto, AiCallFiltersDto } from "./dto/admin-ai-calls.dto";

@ApiTags("Admin: AI usage")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin/ai-calls")
export class AdminAiUsageController {
  constructor(private readonly usage: AiUsageService) {}

  @Get()
  @ApiOperation({ summary: "Every call to the AI provider, newest first, with every detail" })
  list(@Query() query: AdminListAiCallsDto) {
    return this.usage.list(query);
  }

  @Get("summary")
  @ApiOperation({ summary: "Calls, cost, tokens and durations over the filter" })
  summary(@Query() query: AiCallFiltersDto) {
    return this.usage.summary(query);
  }
}
