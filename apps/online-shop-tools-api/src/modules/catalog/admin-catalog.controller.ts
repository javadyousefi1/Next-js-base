import { Controller, Get, Query, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UserRole } from "../../entities/user.entity";
import { CatalogService } from "./catalog.service";
import { AdminListCatalogDto } from "./dto/admin-list-catalog.dto";

@ApiTags("Admin: catalog")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin/catalog-items")
export class AdminCatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  @ApiOperation({ summary: "Every seller's catalog items, newest first" })
  list(@Query() query: AdminListCatalogDto) {
    return this.catalog.adminList(query);
  }
}
