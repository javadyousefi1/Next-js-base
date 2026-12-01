import { GetOtpDto } from "./get-otp.dto";

/** Same body as getOtp; the cooldown is enforced by AuthService. */
export class ResendOtpDto extends GetOtpDto {}
