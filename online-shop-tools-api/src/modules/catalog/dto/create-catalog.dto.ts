import { IsEnum } from "class-validator";

import { CatalogAudience } from "../catalog.types";

export class CreateCatalogDto {
  @IsEnum(CatalogAudience)
  audience: CatalogAudience;
}
