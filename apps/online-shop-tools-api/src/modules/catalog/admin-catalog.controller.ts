import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFiles,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileFieldsInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { imageUploadLimits } from "../../common/helpers/validate-image";
import { UserRole } from "../../entities/user.entity";
import { CatalogService } from "./catalog.service";
import { CATALOG_VIEWS, CatalogAudience, CatalogUploads } from "./catalog.types";
import { AdminListCatalogDto } from "./dto/admin-list-catalog.dto";
import { CreateCatalogDto } from "./dto/create-catalog.dto";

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

  /**
   * The admin tries the catalog step from the panel: a normal item owned by the admin,
   * processed by the real worker and AI, but free (no balance check, no charge).
   */
  @Post("test")
  @ApiOperation({ summary: "Test the catalog step with the admin's own photos, without credits" })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["audience"],
      properties: {
        audience: { type: "string", enum: Object.values(CatalogAudience) },
        ...Object.fromEntries(
          CATALOG_VIEWS.map((view) => [view, { type: "string", format: "binary" }]),
        ),
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      CATALOG_VIEWS.map((name) => ({ name, maxCount: 1 })),
      imageUploadLimits(CATALOG_VIEWS.length, 1),
    ),
  )
  test(
    @CurrentUser("id") adminId: string,
    @Body() dto: CreateCatalogDto,
    @UploadedFiles() files: CatalogUploads,
  ) {
    return this.catalog.create(adminId, dto.audience, files, { free: true });
  }

  @Get(":id")
  @ApiOperation({ summary: "One catalog item of any seller, with its AI totals" })
  detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.catalog.adminDetail(id);
  }
}
