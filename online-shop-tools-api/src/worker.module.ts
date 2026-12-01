import { Module } from "@nestjs/common";

import { AppConfigModule } from "./config/app-config.module";
import { DatabaseModule } from "./database/database.module";
import { CatalogWorkerModule } from "./modules/catalog/catalog-worker.module";
import { GenerationWorkerModule } from "./modules/generation/generation-worker.module";
import { WalletWorkerModule } from "./modules/wallet/wallet-worker.module";
import { CacheModule } from "./services/cache/cache.module";
import { StorageModule } from "./services/storage/storage.module";

/**
 * Background jobs only, without an HTTP server: step 1 (catalog) and step 2
 * (generations), and the payment sweeper. Redis holds the AI limits shared by all workers.
 */
@Module({
  imports: [
    AppConfigModule,
    DatabaseModule,
    CacheModule,
    StorageModule,
    CatalogWorkerModule,
    GenerationWorkerModule,
    WalletWorkerModule,
  ],
})
export class WorkerModule {}
