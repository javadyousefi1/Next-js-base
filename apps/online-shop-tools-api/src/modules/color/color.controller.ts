import { Controller, Get, UseGuards } from "@nestjs/common";
import { ApiBearerAuth, ApiTags } from "@nestjs/swagger";

import { JwtGuard } from "../../common/guards/jwt.guard";
import { ColorService } from "./color.service";

@ApiTags("Colors")
@ApiBearerAuth()
@UseGuards(JwtGuard)
@Controller("api/colors")
export class ColorController {
  constructor(private readonly colors: ColorService) {}

  /** The garment colors for the catalog form (`color` of `POST /api/catalog`). */
  @Get()
  list() {
    return this.colors.list();
  }
}
