import {
  Body,
  Controller,
  Get,
  Param,
  ParseEnumPipe,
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
import { PrivateImage } from "../../common/decorators/private-image.decorator";
import { PaginationDto } from "../../common/dto/pagination.dto";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { streamFile } from "../../common/helpers/stream-file";
import { imageUploadLimits } from "../../common/helpers/validate-image";
import { ModelGender } from "../../entities/model.entity";
import { User } from "../../entities/user.entity";
import { CreateModelDto } from "./dto/create-model.dto";
import { MODEL_ANGLES, ModelAngle, ModelUploads } from "./model-image";
import { ModelService } from "./model.service";

const imageField = { type: "string", format: "binary" };

@ApiTags("Models")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/models")
export class ModelController {
  constructor(private readonly models: ModelService) {}

  @Post()
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "gender", "hasHijab", ...MODEL_ANGLES],
      properties: {
        name: { type: "string" },
        gender: { type: "string", enum: Object.values(ModelGender) },
        hasHijab: { type: "boolean" },
        front: imageField,
        left: imageField,
        right: imageField,
      },
    },
  })
  @UseInterceptors(
    FileFieldsInterceptor(
      MODEL_ANGLES.map((name) => ({ name, maxCount: 1 })),
      imageUploadLimits(3, 3),
    ),
  )
  create(
    @CurrentUser() user: User,
    @Body() dto: CreateModelDto,
    @UploadedFiles() files: ModelUploads,
  ) {
    return this.models.create(user, dto, files);
  }

  @Get()
  list(@CurrentUser("id") userId: string, @Query() pagination: PaginationDto) {
    return this.models.list(userId, pagination);
  }

  @Get(":id")
  detail(@CurrentUser("id") userId: string, @Param("id", ParseUUIDPipe) id: string) {
    return this.models.detail(userId, id);
  }

  @Get(":id/images/:angle")
  @PrivateImage()
  async image(
    @CurrentUser("id") userId: string,
    @Param("id", ParseUUIDPipe) id: string,
    @Param("angle", new ParseEnumPipe(ModelAngle)) angle: ModelAngle,
  ) {
    return streamFile(await this.models.image(userId, id, angle));
  }
}
