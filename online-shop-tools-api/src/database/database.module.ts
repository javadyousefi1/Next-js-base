import { ConfigService } from "@nestjs/config";
import { TypeOrmModule, TypeOrmModuleOptions } from "@nestjs/typeorm";

import { databaseConfig } from "../config/database.config";
import { ENTITIES } from "../entities";

/** PostgreSQL connection shared by the HTTP app and the worker. */
export const DatabaseModule = TypeOrmModule.forRootAsync({
  inject: [ConfigService],
  useFactory: (config: ConfigService): TypeOrmModuleOptions => ({
    ...config.getOrThrow<ReturnType<typeof databaseConfig>>("database"),
    type: "postgres",
    entities: ENTITIES,
    synchronize: false,
  }),
});
