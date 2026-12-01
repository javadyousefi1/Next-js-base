import { ConfigModule } from "@nestjs/config";

import configuration from "./configuration";

/** Global settings shared by the HTTP app and the worker. */
export const AppConfigModule = ConfigModule.forRoot({ isGlobal: true, load: [configuration] });
