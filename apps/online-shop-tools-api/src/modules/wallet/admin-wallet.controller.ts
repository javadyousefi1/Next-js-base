import {
  Body,
  Controller,
  Get,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from "@nestjs/common";
import { ApiBearerAuth, ApiOperation, ApiTags } from "@nestjs/swagger";

import { CurrentUser } from "../../common/decorators/current-user.decorator";
import { Roles } from "../../common/decorators/roles.decorator";
import { JwtGuard } from "../../common/guards/jwt.guard";
import { RolesGuard } from "../../common/guards/roles.guard";
import { UserRole } from "../../entities/user.entity";
import {
  AdjustWalletDto,
  AdminListDto,
  CreateCreditPackageDto,
  UpdateCreditPackageDto,
  UpdateCreditSettingsDto,
} from "./dto/wallet.dto";
import { WalletService } from "./wallet.service";

@ApiTags("Admin: credits")
@ApiBearerAuth()
@UseGuards(JwtGuard, RolesGuard)
@Roles(UserRole.ADMIN)
@Controller("admin")
export class AdminWalletController {
  constructor(private readonly wallets: WalletService) {}

  @Get("credit-packages")
  @ApiOperation({ summary: "All credit packages, including inactive ones" })
  packages() {
    return this.wallets.packages(true);
  }

  @Post("credit-packages")
  @ApiOperation({ summary: "Create a credit package (price in Toman)" })
  createPackage(@Body() dto: CreateCreditPackageDto) {
    return this.wallets.createPackage(dto);
  }

  @Patch("credit-packages/:id")
  @ApiOperation({ summary: "Change or deactivate a package; started purchases are not affected" })
  updatePackage(@Param("id", ParseUUIDPipe) id: string, @Body() dto: UpdateCreditPackageDto) {
    return this.wallets.updatePackage(id, dto);
  }

  @Get("credit-settings")
  @ApiOperation({ summary: "Catalog and generation costs, and the signup bonus" })
  settings() {
    return this.wallets.settings();
  }

  @Patch("credit-settings")
  @ApiOperation({ summary: "Change costs; requests already made keep what they were charged" })
  updateSettings(@Body() dto: UpdateCreditSettingsDto) {
    return this.wallets.updateSettings(dto);
  }

  @Get("wallets/:userId")
  @ApiOperation({ summary: "A user's balance" })
  wallet(@Param("userId", ParseUUIDPipe) userId: string) {
    return this.wallets.wallet(userId);
  }

  @Post("wallets/:userId/adjust")
  @ApiOperation({ summary: "Add (positive) or take (negative) credits; never below zero" })
  adjust(
    @CurrentUser("id") adminId: string,
    @Param("userId", ParseUUIDPipe) userId: string,
    @Body() dto: AdjustWalletDto,
  ) {
    return this.wallets.adjust(adminId, userId, dto);
  }

  @Get("wallet-transactions")
  @ApiOperation({ summary: "Every credit entry, newest first; filter by userId" })
  transactions(@Query() query: AdminListDto) {
    return this.wallets.transactions(query);
  }

  @Get("payments")
  @ApiOperation({ summary: "Every package purchase, newest first; filter by userId" })
  payments(@Query() query: AdminListDto) {
    return this.wallets.paymentsOf(query);
  }
}
