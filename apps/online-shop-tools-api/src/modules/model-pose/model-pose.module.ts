import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";

import { ModelPose } from "../../entities/model-pose.entity";
import { Model } from "../../entities/model.entity";
import { Pose } from "../../entities/pose.entity";
import { AdminModelPoseController } from "./admin-model-pose.controller";
import { ModelPoseService } from "./model-pose.service";

@Module({
  imports: [TypeOrmModule.forFeature([ModelPose, Model, Pose])],
  controllers: [AdminModelPoseController],
  providers: [ModelPoseService],
})
export class ModelPoseModule {}
