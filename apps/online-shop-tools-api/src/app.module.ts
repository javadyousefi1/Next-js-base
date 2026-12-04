import { DynamicModule, Module } from "@nestjs/common";

import { AppConfigModule } from "./config/app-config.module";
import { DatabaseModule } from "./database/database.module";
import { AiUsageModule } from "./modules/ai-usage/ai-usage.module";
import { AuthModule } from "./modules/auth/auth.module";
import { BackgroundModule } from "./modules/background/background.module";
import { CatalogWorkerModule } from "./modules/catalog/catalog-worker.module";
import { CatalogModule } from "./modules/catalog/catalog.module";
import { ColorModule } from "./modules/color/color.module";
import { GenerationWorkerModule } from "./modules/generation/generation-worker.module";
import { GenerationModule } from "./modules/generation/generation.module";
import { HealthModule } from "./modules/health/health.module";
import { ModelPoseModule } from "./modules/model-pose/model-pose.module";
import { ModelModule } from "./modules/model/model.module";
import { PoseModule } from "./modules/pose/pose.module";
import { UserModule } from "./modules/user/user.module";
import { WalletWorkerModule } from "./modules/wallet/wallet-worker.module";
import { WalletModule } from "./modules/wallet/wallet.module";
import { CacheModule } from "./services/cache/cache.module";
import { StorageModule } from "./services/storage/storage.module";

@Module({})
export class AppModule {
  /** `withWorker` also runs the background workers in this process (RUN_MODE=all). */
  static register({ withWorker }: { withWorker: boolean }): DynamicModule {
    return {
      module: AppModule,
      imports: [
        AppConfigModule,
        DatabaseModule,
        CacheModule,
        StorageModule,
        AuthModule,
        CatalogModule,
        ColorModule,
        GenerationModule,
        UserModule,
        HealthModule.register({ withWorker }),
        ModelModule,
        ModelPoseModule,
        PoseModule,
        BackgroundModule,
        WalletModule,
        AiUsageModule,
        ...(withWorker ? [CatalogWorkerModule, GenerationWorkerModule, WalletWorkerModule] : []),
      ],
    };
  }
}
