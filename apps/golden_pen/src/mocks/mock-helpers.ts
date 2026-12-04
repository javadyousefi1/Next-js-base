import { HttpResponse } from "msw/http";

import { env } from "@/env";

import { db, type MockUser } from "./db";

/** Helpers shared by the MSW handler files. */

export const RESPONSE_DELAY_MS = 150;

/** An upstream URL (`API_BASE_URL` + path), the address the BFF calls. */
export const url = (path: string) => `${env.API_BASE_URL.replace(/\/$/, "")}${path}`;

/** The user a bearer token (an unsigned, JWT-shaped mock token) belongs to, if it is valid and not expired. */
export function userOf(token: string | undefined): MockUser | undefined {
  try {
    const payload = JSON.parse(Buffer.from(token?.split(".")[1] ?? "", "base64url").toString());
    if (typeof payload.exp !== "number" || payload.exp * 1000 < Date.now()) return undefined;
    return db.users.find((user) => user.id === payload.sub);
  } catch {
    return undefined;
  }
}

/** The signed-in user of a request (`Authorization: Bearer …`). */
export const callerOf = (request: Request) =>
  userOf(request.headers.get("authorization")?.replace("Bearer ", ""));

/** The backend's error body (problem response): `title` is the error code, `detail` the message. */
export const problem = (status: number, detail: string, code: string) =>
  HttpResponse.json(
    { title: code, status, detail },
    { status, headers: { "Content-Type": "application/problem+json" } },
  );
