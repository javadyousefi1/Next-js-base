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
import { BackgroundName } from "../../entities/background.entity";
import { UserRole } from "../../entities/user.entity";
import { BackgroundService } from "./background.service";
import { CreateBackgroundDto, ListBackgroundsDto } from "./dto/background.dto";

@ApiTags("Backgrounds")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/backgrounds")
export class BackgroundController {
  constructor(private readonly backgrounds: BackgroundService) {}

  @Post()
  @UseGuards(RolesGuard)
  @Roles(UserRole.ADMIN)
  @ApiConsumes("multipart/form-data")
  @ApiBody({
    schema: {
      type: "object",
      required: ["name", "image"],
      properties: {
        name: { type: "string", enum: Object.values(BackgroundName) },
        image: { type: "string", format: "binary" },
      },
    },
  })
  @UseInterceptors(FileInterceptor("image", imageUploadLimits(1, 1)))
  create(@Body() dto: CreateBackgroundDto, @UploadedFile() image?: { buffer: Buffer }) {
    return this.backgrounds.create(dto.name, image);
  }

  @Get()
  list(@Query() query: ListBackgroundsDto) {
    return this.backgrounds.list(query);
  }

  @Get(":id/image")
  @PrivateImage()
  async image(@Param("id", ParseUUIDPipe) id: string) {
    return streamFile(await this.backgrounds.image(id));
  }
}
