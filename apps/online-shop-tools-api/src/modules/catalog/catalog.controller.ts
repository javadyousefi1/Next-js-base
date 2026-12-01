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
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { imageUploadLimits } from "../../common/helpers/validate-image";
import { CatalogService } from "./catalog.service";
import { CATALOG_VIEWS, CatalogAudience, CatalogUploads } from "./catalog.types";
import { CreateCatalogDto } from "./dto/create-catalog.dto";

@ApiTags("Catalog")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Post()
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
  create(
    @CurrentUser("id") ownerId: string,
    @Body() dto: CreateCatalogDto,
    @UploadedFiles() files: CatalogUploads,
  ) {
    return this.catalog.create(ownerId, dto.audience, files);
  }

  @Get()
  list(@CurrentUser("id") ownerId: string, @Query() query: PaginationDto) {
    return this.catalog.list(ownerId, query);
  }

  @Get(":id")
  detail(@CurrentUser("id") ownerId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.catalog.detail(ownerId, id);
  }
}
