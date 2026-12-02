import { FileFieldsInterceptor } from "@nestjs/platform-express";
import { IsEnum, IsIn, Matches } from "class-validator";

import { imageUploadLimits } from "../../../common/helpers/validate-image";
import { CATALOG_VIEWS, CatalogAudience } from "../catalog.types";
import {
  CatalogGarment,
  GARMENT_MATERIAL_KEYS,
  GARMENT_TYPE_KEYS,
  GarmentMaterial,
  GarmentType,
} from "../garment";

/** The multipart fields of a new catalog item (the photos come as files). */
export class CreateCatalogDto implements CatalogGarment {
  @IsEnum(CatalogAudience)
  audience: CatalogAudience;

  @IsIn(GARMENT_TYPE_KEYS)
  garmentType: GarmentType;

  @IsIn(GARMENT_MATERIAL_KEYS)
  material: GarmentMaterial;

  /** A key from `GET /api/colors` (checked against the table on create). */
  @Matches(/^[a-z_]{1,30}$/)
  color: string;
}

/** Swagger: the multipart body of `POST /api/catalog` and `POST /admin/catalog-items/test`. */
export const CREATE_CATALOG_BODY = {
  schema: {
    type: "object",
    required: ["audience", "garmentType", "material", "color"] satisfies (keyof CreateCatalogDto)[],
    properties: {
      audience: { type: "string", enum: Object.values(CatalogAudience) },
      garmentType: { type: "string", enum: GARMENT_TYPE_KEYS },
      material: { type: "string", enum: GARMENT_MATERIAL_KEYS },
      color: { type: "string", example: "charcoal", description: "A key from GET /api/colors" },
      ...Object.fromEntries(
        CATALOG_VIEWS.map((view) => [view, { type: "string", format: "binary" }]),
      ),
    },
  },
};

/** One file per view and exactly the DTO's text fields (multer rejects anything more). */
export const CatalogUploadInterceptor = FileFieldsInterceptor(
  CATALOG_VIEWS.map((name) => ({ name, maxCount: 1 })),
  imageUploadLimits(CATALOG_VIEWS.length, CREATE_CATALOG_BODY.schema.required.length),
);
