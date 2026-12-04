import type { NextRequest } from "next/server";

import { otpVerifyInputSchema } from "@/features/auth/schemas/auth.schema";
import { setAuthCookies } from "@/server/auth/cookies";
import { upstreamOtpVerify } from "@/server/auth/upstream-auth";
import { bffError, bffJson } from "@/server/bff/responses";

/** BFF code check (OTP login and registration): stores the tokens in httpOnly cookies. */
export async function POST(request: NextRequest) {
  const input = otpVerifyInputSchema.safeParse(await request.json().catch(() => null));
  if (!input.success) return bffJson({ message: "Invalid input" }, { status: 400 });

  try {
    const { user, tokens } = await upstreamOtpVerify(input.data);
    const response = bffJson({ user });
    setAuthCookies(response.cookies, tokens);
    return response;
  } catch (error) {
    return bffError(error);
  }
}
