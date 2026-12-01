import { ApiProperty } from "@nestjs/swagger";
import { IsString, Length, Matches } from "class-validator";

import { GetOtpDto } from "./get-otp.dto";

export class VerifyOtpDto extends GetOtpDto {
  @ApiProperty({ example: "1234", description: "4-digit OTP code received via SMS" })
  @IsString()
  @Length(4, 4, { message: "کد OTP باید ۴ رقم باشد" })
  @Matches(/^[0-9]{4}$/, { message: "کد OTP فقط شامل اعداد است" })
  otp: string;
}
