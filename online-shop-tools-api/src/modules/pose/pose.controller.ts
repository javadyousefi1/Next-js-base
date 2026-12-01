import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Post,
  Query,
  UploadedFile,
  UseGuards,
  UseInterceptors,
} from "@nestjs/common";
import { FileInterceptor } from "@nestjs/platform-express";
import { ApiBearerAuth, ApiBody, ApiConsumes, ApiTags } from "@nestjs/swagger";

import { PrivateImage } from "../../common/decorators/private-image.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { streamFile } from "../../common/helpers/stream-file";
import { imageUploadLimits } from "../../common/helpers/validate-image";
import { PoseName } from "../../entities/pose.entity";
import { UserRole } from "../../entities/user.entity";
import { CreatePoseDto, ListPosesDto } from "./dto/pose.dto";
import { PoseService } from "./pose.service";

@ApiTags("Poses")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/poses")
export class PoseController {
  constructor(private readonly poses: PoseService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "image"],
      properties: {
        name: { type: "string", enum: Object.values(PoseName) },
        image: { type: "string", format: "binary" },
      },
    },
  })
  @UseInterceptors(FileInterceptor("image", imageUploadLimits(1, 1)))
  create(@Body() dto: CreatePoseDto, @UploadedFile() image?: { buffer: Buffer }) {
    return this.poses.create(dto.name, image);
  }

  @Get()
  list(@Query() query: ListPosesDto) {
    return this.poses.list(query);
  }

  @Get(":id/image")
  @PrivateImage()
  async image(@Param("id", ParseUUIDPipe) id: string) {
    return streamFile(await this.poses.image(id));
  }
}
