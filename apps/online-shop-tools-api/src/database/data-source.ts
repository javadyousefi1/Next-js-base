import "reflect-metadata";
import { config } from "dotenv";
import { DataSource } from "typeorm";

import { databaseConfig } from "../config/database.config";
import { ENTITIES } from "../entities";

config();

/** Used by the TypeORM CLI (`migration:*` scripts) with the same entities as the app. */
export const AppDataSource = new DataSource({
  type: "postgres",
  ...databaseConfig(),
  entities: ENTITIES,
  migrations: [__dirname + "/migrations/*.{ts,js}"],
  migrationsTableName: "migrations",
});
