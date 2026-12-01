import {
  Body,
  Controller,
  Delete,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiResponse, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { User, UserRole } from "../../entities/user.entity";
import { GetUsersDto } from "./dto/get-users.dto";
import { UpdateUserDto } from "./dto/update-user.dto";
import { UserService } from "./user.service";

@ApiTags("User")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Controller("user")
export class UserController {
  constructor(private readonly userService: UserService) {}

  @Get()
  @Roles(UserRole.ADMIN)
  @ApiOperation({
    summary: "Get users (paginated)",
    description: "**Admin only.** Filter by OTP verification, role and phone/name search.",
  })
  @ApiResponse({ status: 200, description: "Paginated user list." })
  findAll(@Query() dto: GetUsersDto) {
    return this.userService.findAll(dto);
  }

  @Get("stats")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Verified / unverified user counts", description: "**Admin only.**" })
  stats(@Query() dto: GetUsersDto) {
    return this.userService.stats(dto);
  }

  @Get("me")
  @ApiOperation({ summary: "The signed-in user" })
  me(@CurrentUser("id") userId: string) {
    return this.userService.me(userId);
  }

  @Patch()
  @ApiOperation({ summary: "Update own profile" })
  @ApiResponse({ status: 200, description: "Profile updated." })
  updateProfile(@CurrentUser() user: User, @Body() dto: UpdateUserDto) {
    return this.userService.updateProfile(user.id, dto);
  }

  @Delete(":id")
  @Roles(UserRole.ADMIN)
  @ApiOperation({ summary: "Soft delete user", description: "**Admin only.**" })
  @ApiResponse({ status: 200, description: "User deleted." })
  @ApiResponse({ status: 404, description: "User not found." })
  remove(@Param("id", ParseUUIDPipe) id: string) {
    return this.userService.remove(id);
  }
}
