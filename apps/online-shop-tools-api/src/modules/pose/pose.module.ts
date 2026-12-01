import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { Pose } from "../../entities/pose.entity";
import { PoseController } from "./pose.controller";
import { PoseService } from "./pose.service";

@Module({
  imports: [TypeOrmModule.forFeature([Pose])],
  controllers: [PoseController],
  providers: [PoseService],
})
export class PoseModule {}
