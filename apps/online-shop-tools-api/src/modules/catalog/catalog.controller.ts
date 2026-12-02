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
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { CatalogService } from "./catalog.service";
import { CatalogUploads } from "./catalog.types";
import {
  CatalogUploadInterceptor,
  CREATE_CATALOG_BODY,
  CreateCatalogDto,
} from "./dto/create-catalog.dto";

@ApiTags("Catalog")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/catalog")
export class CatalogController {
  constructor(private readonly catalog: CatalogService) {}

  @Post()
  @ApiConsumes("multipart/form-data")
  @ApiBody(CREATE_CATALOG_BODY)
  @UseInterceptors(CatalogUploadInterceptor)
  create(
    @CurrentUser("id") ownerId: string,
    @Body() dto: CreateCatalogDto,
    @UploadedFiles() files: CatalogUploads,
  ) {
    return this.catalog.create(ownerId, dto, files);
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
