import { Transform } from "class-transformer";
import { IsBoolean, IsEnum, IsString, Length } from "class-validator";

import { ModelGender } from "../../../entities/model.entity";

export class CreateModelDto {
  @Transform(({ value }) => (typeof value === "string" ? value.trim() : value))
  @IsString()
  @Length(1, 100)
  name: string;

  @IsEnum(ModelGender)
  gender: ModelGender;

  // Multipart fields are strings. Read the raw value before implicit boolean conversion.
  @Transform(({ obj }) => {
    const raw = obj.hasHijab;
    if (raw === "true") return true;
    if (raw === "false") return false;
    return raw;
  })
  @IsBoolean()
  hasHijab: boolean;
}
