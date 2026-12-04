import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiOperation, ApiTags } from "@nestjs/swagger";

import { PrivateImage } from "../../common/decorators/private-image.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { streamFile } from "../../common/helpers/stream-file";
import { imageUploadLimits } from "../../common/helpers/validate-image";
import { UserRole } from "../../entities/user.entity";
import { UploadModelPoseDto, ListModelPosesDto } from "./dto/model-pose.dto";
import { ModelPoseService } from "./model-pose.service";

/** The base photos of the `base-edit` generation strategy: one per model and pose. */
@ApiTags("Admin: model poses")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin/model-poses")
export class AdminModelPoseController {
  constructor(private readonly modelPoses: ModelPoseService) {}

  @Get()
  @ApiOperation({ summary: "Base photos, newest first, optionally of one model or pose" })
  list(@Query() query: ListModelPosesDto) {
    return this.modelPoses.list(query);
  }

  @Post()
  @ApiOperation({
    summary:
      "Upload the base photo of a model in a pose (portrait): new, or replaces the pair's photo",
  })
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["modelId", "poseId", "image"],
      properties: {
        modelId: { type: "string", format: "uuid" },
        poseId: { type: "string", format: "uuid" },
        image: { type: "string", format: "binary" },
      },
    },
  })
  @UseInterceptors(FileInterceptor("image", imageUploadLimits(1, 2)))
  upload(@Body() dto: UploadModelPoseDto, @UploadedFile() image?: { buffer: Buffer }) {
    return this.modelPoses.upload(dto, image);
  }

  @Delete(":id")
  @HttpCode(204)
  @ApiOperation({ summary: "Delete a base photo (older generations keep the one they used)" })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.modelPoses.remove(id);
  }

  @Get(":id/image")
  @PrivateImage()
  async image(@Param("id", ParseUUIDPipe) id: string) {
    return streamFile(await this.modelPoses.image(id));
  }

  @Get(":id")
  detail(@Param("id", ParseUUIDPipe) id: string) {
    return this.modelPoses.detail(id);
  }
}
