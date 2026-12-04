import { http, HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";

import { AUTH_ENDPOINTS } from "@/features/auth/auth.backend";
import { BASE_INFO_ENUMS_ENDPOINT } from "@/features/base-info/base-info.api";
import { IDENTITY_ENDPOINT } from "@/features/identity-requests/identity-requests.api";
import {
  CREATE_INVITE_LINK_ENDPOINT,
  INVITE_LINKS_ENDPOINT,
} from "@/features/invite-links/invite-links.api";
import { PROFILE_ENDPOINT, UPDATE_ENDPOINT } from "@/features/profile/profile.api";
import { UPLOAD_ENDPOINT } from "@/features/profile/profile.backend";
import { PAGE_INDEX_BASE, USERS_ENDPOINT } from "@/features/users/users.api";

import { clientMeResponse, findClient } from "./clients-data";
import { clientsHandlers } from "./clients-handlers";
import { db, MOCK_OTP_CODE, type MockUser } from "./db";
import {
  DEFAULT_EXPIRES_IN_DAYS,
  inviteUrlOf,
  mockInviteLinks,
  type MockInviteLink,
} from "./invite-links-data";
import { problem, RESPONSE_DELAY_MS, url, userOf } from "./mock-helpers";
import { emptyIdentity, identityResponse, MOCK_CITIES, MOCK_PROVINCES } from "./profile-data";
import { mockListedUsers } from "./users-data";

/**
 * MSW handlers that imitate the API: the new `/auth/*` + `/users/me`, and the old `/User/*` paths
 * of the pages not migrated yet. They answer the server-side requests our BFF makes to
 * `API_BASE_URL`.
 */

/** `PUT /User/Update` section types and the keys each section must carry. */
const UPDATE_TYPE_INFO = 1;
const UPDATE_TYPE_IDENTITY = 2;
const INFO_KEYS = ["firstName", "lastName", "phoneNumber", "username", "email"];
const IDENTITY_KEYS = [
  "specialty",
  "bio",
  "licenseNumber",
  "barAssociation",
  "provinceId",
  "cityId",
  "officeAddress",
  "companyName",
  "nationalId",
  "companyNationalId",
  "companyRegistrationNumber",
  "companyRepresentativeName",
];

/** `PUT /User/Identity` `actionType`s and the identity statuses they move to. */
const IDENTITY_REQUEST = 1;
const IDENTITY_VERIFY = 2;
const IDENTITY_REVOKE = 4;
const IDENTITY_REQUESTED = 1;
const IDENTITY_VERIFIED = 3;
/** verify → Verified (3), reject → Rejected (4), revoke → Revoked (5). */
const IDENTITY_REVIEW_STATUS: Record<number, number> = { 2: 3, 3: 4, 4: 5 };

const ACCESS_TOKEN_MINUTES = 60;
const REFRESH_TOKEN_DAYS = 30;

/** `roleId` of `POST /auth/register` → the role string on the token. There is no id 4. */
const ROLE_BY_ID: Record<number, string> = {
  1: "super-admin",
  2: "lawyer",
  3: "intern",
  5: "client",
};

const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString("base64url");

/** An unsigned, JWT-shaped token: `header.payload.signature` (base64url), payload `{ sub, exp, jti }`. */
function jwtFor(user: MockUser, lifetimeSeconds: number) {
  const exp = Math.floor(Date.now() / 1000) + lifetimeSeconds;
  const claims = { sub: user.id, exp, jti: crypto.randomUUID() };
  return `${encode({ alg: "none", typ: "JWT" })}.${encode(claims)}.mock`;
}

/** A fresh `Tokens` pair; the refresh token is remembered so refresh and logout can spend it. */
function issueTokens(user: MockUser) {
  const refreshToken = jwtFor(user, REFRESH_TOKEN_DAYS * 24 * 3600);
  db.refreshTokens.set(refreshToken, user.id);
  return { accessToken: jwtFor(user, ACCESS_TOKEN_MINUTES * 60), refreshToken };
}

const findByPhone = (phoneNumber: unknown) =>
  db.users.find((user) => user.phoneNumber === phoneNumber);

/**
 * `GET /users/me` (the new API) and `GET /User/Get` (kept for the pages not migrated yet): the
 * bearer's own user, or `userId` = another user of the back-office list (the identity review).
 */
const meHandler = ({ request }: { request: Request }) => {
  const user = userOf(request.headers.get("authorization")?.replace("Bearer ", ""));
  if (!user) return new HttpResponse(null, { status: 401 });
  const query = new URL(request.url).searchParams;
  const includeIdentity = query.get("includeIdentity") === "true";

  // `userId`: one of the lawyer's own clients, or another user of the back-office list (the identity review).
  const userId = query.get("userId");
  if (userId) {
    const client = findClient(userId);
    if (client) {
      return client.lawyerId === user.id
        ? HttpResponse.json(clientMeResponse(client, includeIdentity))
        : problem(403, "این موکل متعلق به شما نیست.", "Users.Forbidden");
    }
    const listed = mockListedUsers.find((candidate) => candidate.id === userId);
    if (!listed) return problem(404, "کاربر پیدا نشد.", "User.NotFound");
    const [firstName = "", ...rest] = listed.fullName.split(" ");
    return HttpResponse.json({
      info: {
        id: listed.id,
        fullName: listed.fullName,
        firstName,
        lastName: rest.join(" "),
        phoneNumber: listed.phoneNumber,
        isPhoneNumberVerified: listed.isPhoneNumberVerified,
        email: listed.email,
        username: listed.username,
        isActive: listed.isActive,
        avatarUrl: listed.avatarUrl,
        roles: listed.roles,
      },
      identity: includeIdentity && listed.identity ? identityResponse(listed.identity) : null,
    });
  }

  return HttpResponse.json({
    info: {
      id: user.id,
      fullName: `${user.firstName} ${user.lastName}`,
      firstName: user.firstName,
      lastName: user.lastName,
      phoneNumber: user.phoneNumber,
      isPhoneNumberVerified: user.isPhoneNumberVerified,
      email: user.email,
      username: user.username,
      isActive: true,
      avatarUrl: user.avatarUrl,
      roles: user.roles,
    },
    // The identity only comes with `includeIdentity=true`.
    identity: includeIdentity && user.identity ? identityResponse(user.identity) : null,
  });
};

export const handlers = [
  ...clientsHandlers,

  http.post(url(AUTH_ENDPOINTS.requestOtp), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as { phoneNumber?: string };
    if (!findByPhone(body.phoneNumber))
      return problem(404, "حسابی با این شماره موبایل وجود ندارد.", "Users.NotFound");
    // The mock "sends" MOCK_OTP_CODE.
    return new HttpResponse(null, { status: 204 });
  }),

  http.put(url(AUTH_ENDPOINTS.resendOtp), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as { phoneNumber?: string };
    if (!findByPhone(body.phoneNumber))
      return problem(404, "حسابی با این شماره موبایل وجود ندارد.", "Users.NotFound");
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(url(AUTH_ENDPOINTS.login), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as { phoneNumber?: string; password?: string | null };
    const user = findByPhone(body.phoneNumber);
    if (!user) return problem(404, "حسابی با این شماره موبایل وجود ندارد.", "Users.NotFound");

    // No password → the backend sends an SMS code (the mock "sends" MOCK_OTP_CODE).
    if (body.password === undefined || body.password === null) {
      return HttpResponse.json({ requiresOtp: true, tokens: null });
    }

    if (user.password === null || user.password !== body.password) {
      return problem(400, "شماره موبایل یا رمز عبور اشتباه است.", "Auth.InvalidCredentials");
    }
    return HttpResponse.json({ requiresOtp: false, tokens: issueTokens(user) });
  }),

  http.post(url(AUTH_ENDPOINTS.register), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as {
      firstName?: string;
      lastName?: string;
      phone?: string;
      roleId?: number;
      password?: string;
    };
    if (!body.firstName || !body.lastName || !body.phone || !body.password) {
      return problem(400, "اطلاعات ثبت‌نام کامل نیست.", "Auth.InvalidRegistration");
    }
    if (body.roleId === undefined || !(body.roleId in ROLE_BY_ID)) {
      return problem(400, "نقش انتخاب‌شده معتبر نیست.", "Auth.InvalidRegistration");
    }
    if (findByPhone(body.phone))
      return problem(409, "این شماره موبایل قبلاً ثبت‌نام کرده است.", "Users.Conflict");

    const user: MockUser = {
      id: crypto.randomUUID(),
      firstName: body.firstName,
      lastName: body.lastName,
      phoneNumber: body.phone,
      password: body.password,
      isPhoneNumberVerified: true,
      roles: [ROLE_BY_ID[body.roleId] as string],
      email: null,
      username: null,
      avatarUrl: null,
      identity: null,
    };
    db.users.push(user);
    return HttpResponse.json(issueTokens(user));
  }),

  http.post(url(AUTH_ENDPOINTS.verifyOtp), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as { phoneNumber?: string; code?: string };
    const user = findByPhone(body.phoneNumber);
    if (!user) return problem(404, "حسابی با این شماره موبایل وجود ندارد.", "Users.NotFound");
    if (body.code !== MOCK_OTP_CODE)
      return problem(400, "کد واردشده اشتباه است یا منقضی شده است.", "Otp.Invalid");

    user.isPhoneNumberVerified = true;
    return HttpResponse.json(issueTokens(user));
  }),

  // Rotating refresh: the sent refresh token is spent; a reused one is rejected.
  http.post(url(AUTH_ENDPOINTS.refresh), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const body = (await request.json()) as { refreshToken?: string };
    const userId = body.refreshToken ? db.refreshTokens.get(body.refreshToken) : undefined;
    const user = db.users.find((candidate) => candidate.id === userId);
    if (!body.refreshToken || !user) {
      return problem(401, "نشست شما منقضی شده است.", "Auth.InvalidRefreshToken");
    }
    db.refreshTokens.delete(body.refreshToken);
    return HttpResponse.json(issueTokens(user));
  }),

  http.post(url(AUTH_ENDPOINTS.logout), async ({ request }) => {
    const body = (await request.json()) as { refreshToken?: string };
    if (body.refreshToken) db.refreshTokens.delete(body.refreshToken);
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(url(PROFILE_ENDPOINT), meHandler),

  http.get(url(AUTH_ENDPOINTS.me), meHandler),

  http.get(url(USERS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    if (!userOf(token)) return new HttpResponse(null, { status: 401 });

    const query = new URL(request.url).searchParams;
    const fullName = query.get("FullName");
    const phoneNumber = query.get("PhoneNumber");
    const role = query.get("Role");
    const identityStatus = query.get("IdentityStatus");
    const includeIdentity = query.get("IncludeIdentity") === "true";
    const pageIndex = Number(query.get("PageIndex") ?? PAGE_INDEX_BASE);
    const pageSize = Number(query.get("PageSize") ?? 10);

    const matches = mockListedUsers.filter(
      (user) =>
        (!fullName || user.fullName.includes(fullName)) &&
        (!phoneNumber || user.phoneNumber.includes(phoneNumber)) &&
        (!role || user.roles.includes(role)) &&
        (identityStatus === null ||
          (user.identity !== null && user.identity.statusType === Number(identityStatus))),
    );
    const start = (pageIndex - PAGE_INDEX_BASE) * pageSize;
    const items = matches
      .slice(start, start + pageSize)
      .map((user) => ({ ...user, identity: includeIdentity ? user.identity : null }));

    return HttpResponse.json({ items, totalCount: matches.length });
  }),

  http.get(url(INVITE_LINKS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    if (!userOf(token)) return new HttpResponse(null, { status: 401 });

    const query = new URL(request.url).searchParams;
    const isUsed = query.get("IsUsed");
    const pageIndex = Number(query.get("PageIndex") ?? PAGE_INDEX_BASE);
    const pageSize = Number(query.get("PageSize") ?? 10);

    const matches = mockInviteLinks.filter(
      (link) => isUsed === null || (link.usedAt !== null) === (isUsed === "true"),
    );
    const start = (pageIndex - PAGE_INDEX_BASE) * pageSize;

    return HttpResponse.json({
      items: matches.slice(start, start + pageSize),
      totalCount: matches.length,
    });
  }),

  http.post(url(CREATE_INVITE_LINK_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const token = request.headers.get("authorization")?.replace("Bearer ", "");
    if (!userOf(token)) return new HttpResponse(null, { status: 401 });

    const body = (await request.json()) as {
      firstName?: string;
      lastName?: string;
      phoneNumber?: string;
      expiresInDays?: number | null;
    };
    if (!body.firstName || !body.lastName || !body.phoneNumber) {
      return problem(400, "نام، نام خانوادگی و شماره موبایل الزامی است.", "InviteLink.Invalid");
    }
    // One valid (unused, not expired) link per phone number.
    const hasValidLink = mockInviteLinks.some(
      (link) => link.phoneNumber === body.phoneNumber && link.isValid && link.usedAt === null,
    );
    if (hasValidLink) {
      return problem(409, "برای این شماره یک لینک دعوت فعال وجود دارد.", "InviteLink.Conflict");
    }

    const days = body.expiresInDays ?? DEFAULT_EXPIRES_IN_DAYS;
    const newToken = crypto.randomUUID().replaceAll("-", "");
    const now = new Date();
    const link: MockInviteLink = {
      id: crypto.randomUUID(),
      token: newToken,
      inviteUrl: inviteUrlOf(newToken),
      firstName: body.firstName,
      lastName: body.lastName,
      phoneNumber: body.phoneNumber,
      expiresAt: new Date(now.getTime() + days * 86_400_000).toISOString(),
      usedAt: null,
      usedByUserId: null,
      isValid: true,
      createdAt: now.toISOString(),
    };
    mockInviteLinks.unshift(link);

    return HttpResponse.json({
      id: link.id,
      token: link.token,
      inviteUrl: link.inviteUrl,
      expiresAt: link.expiresAt,
      firstName: link.firstName,
      lastName: link.lastName,
      phoneNumber: link.phoneNumber,
    });
  }),

  http.put(url(UPDATE_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const user = userOf(request.headers.get("authorization")?.replace("Bearer ", ""));
    if (!user) return new HttpResponse(null, { status: 401 });

    const body = (await request.json()) as {
      type?: number;
      info?: Record<string, string | null> | null;
      identity?: Record<string, unknown> | null;
    };

    if (body.type === UPDATE_TYPE_INFO) {
      const info = body.info;
      if (!info || INFO_KEYS.some((key) => !(key in info))) {
        return problem(400, "همه فیلدهای اطلاعات پایه باید ارسال شوند.", "User.Invalid");
      }
      if (!info.firstName || !info.lastName || !info.phoneNumber) {
        return problem(400, "نام، نام خانوادگی و شماره موبایل الزامی است.", "User.Invalid");
      }
      const taken = findByPhone(info.phoneNumber);
      if (taken && taken.id !== user.id) {
        return problem(409, "این شماره موبایل قبلاً ثبت شده است.", "User.Conflict");
      }
      user.firstName = info.firstName;
      user.lastName = info.lastName;
      user.phoneNumber = info.phoneNumber;
      user.username = info.username ?? null;
      user.email = info.email ?? null;
      return new HttpResponse(null, { status: 204 });
    }

    if (body.type === UPDATE_TYPE_IDENTITY) {
      const identity = body.identity;
      if (!identity || IDENTITY_KEYS.some((key) => !(key in identity))) {
        return problem(400, "همه فیلدهای اطلاعات هویتی باید ارسال شوند.", "User.Invalid");
      }
      // The mock keeps the status and the documents; the office address is not stored.
      const { officeAddress: _officeAddress, ...fields } = identity;
      user.identity = { ...(user.identity ?? emptyIdentity()), ...fields };
      return new HttpResponse(null, { status: 204 });
    }

    return problem(400, "نوع به‌روزرسانی معتبر نیست.", "User.Invalid");
  }),

  http.put(url(IDENTITY_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const caller = userOf(request.headers.get("authorization")?.replace("Bearer ", ""));
    if (!caller) return new HttpResponse(null, { status: 401 });

    const body = (await request.json()) as {
      actionType?: number;
      userId?: string;
      message?: string;
    };
    const now = new Date().toISOString();

    // Request: the signed-in user asks for verification (`userId` is ignored).
    if (body.actionType === IDENTITY_REQUEST) {
      const status = caller.identity?.statusType ?? 0;
      if (status === IDENTITY_REQUESTED || status === IDENTITY_VERIFIED) {
        return problem(
          400,
          "درخواست احراز هویت در این وضعیت ممکن نیست.",
          "UserErrors.InvalidIdentityAction",
        );
      }
      const identity = caller.identity;
      const isComplete =
        identity !== null &&
        Boolean(identity.nationalId) &&
        Boolean(identity.specialty) &&
        identity.documents.length > 0;
      if (!identity || !isComplete) {
        return problem(400, "پروفایل کاربر کامل نیست.", "UserErrors.ProfileNotComplete");
      }
      identity.statusType = IDENTITY_REQUESTED;
      identity.requestedAt = now;
      identity.message = null;
      return new HttpResponse(null, { status: 204 });
    }

    // Verify / reject / revoke: super-admin only, on a user of the back-office list.
    const target = IDENTITY_REVIEW_STATUS[body.actionType ?? 0];
    if (target === undefined) {
      return problem(400, "عملیات معتبر نیست.", "UserErrors.InvalidIdentityAction");
    }
    if (!caller.roles.includes("super-admin")) {
      return problem(403, "دسترسی لازم را ندارید.", "Auth.Forbidden");
    }
    const user = mockListedUsers.find((candidate) => candidate.id === body.userId);
    if (!user) return problem(404, "کاربر پیدا نشد.", "User.NotFound");

    const status = user.identity?.statusType ?? 0;
    const isRevoke = body.actionType === IDENTITY_REVOKE;
    if (isRevoke ? status !== IDENTITY_VERIFIED : status !== IDENTITY_REQUESTED) {
      return problem(
        400,
        isRevoke
          ? "فقط احراز هویت تأییدشده قابل ابطال است."
          : "این درخواست دیگر در انتظار بررسی نیست.",
        isRevoke ? "UserErrors.InvalidIdentityAction" : "UserErrors.IdentityNotInRequestedState",
      );
    }
    const needsMessage = body.actionType !== IDENTITY_VERIFY;
    if (needsMessage && !body.message?.trim()) {
      return problem(400, "دلیل الزامی است.", "UserErrors.InvalidIdentityAction");
    }
    if (!user.identity) return problem(404, "هویت کاربر پیدا نشد.", "User.NotFound");
    user.identity.statusType = target;
    user.identity.verifiedAt = now;
    user.identity.message = needsMessage ? (body.message?.trim() ?? null) : null;
    return new HttpResponse(null, { status: 204 });
  }),

  http.post(url(UPLOAD_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    const user = userOf(request.headers.get("authorization")?.replace("Bearer ", ""));
    if (!user) return new HttpResponse(null, { status: 401 });

    const form = await request.formData();
    const uploadType = form.get("uploadType");
    const fieldType = form.get("fieldType");
    const file = form.get("file");
    const originalFileName = form.get("originalFileName");

    if (uploadType === "1") {
      // No file: the avatar is deleted. Otherwise it is kept as a data URL.
      if (file instanceof File) {
        const bytes = Buffer.from(await file.arrayBuffer()).toString("base64");
        user.avatarUrl = `data:${file.type};base64,${bytes}`;
      } else {
        user.avatarUrl = null;
      }
      return new HttpResponse(null, { status: 204 });
    }

    if (uploadType === "2" && file instanceof File && typeof fieldType === "string") {
      if (fieldType !== "licenseFile" && fieldType !== "documents") {
        return problem(400, "نوع مدرک معتبر نیست.", "Upload.Invalid");
      }
      const identity = user.identity ?? emptyIdentity();
      user.identity = identity;
      identity.documents.push({
        fieldType,
        name: typeof originalFileName === "string" ? originalFileName : file.name,
        url: `https://example.com/documents/${encodeURIComponent(file.name)}`,
      });
      return new HttpResponse(null, { status: 204 });
    }

    return problem(400, "درخواست بارگذاری معتبر نیست.", "Upload.Invalid");
  }),

  http.get(url(BASE_INFO_ENUMS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);

    if (!userOf(request.headers.get("authorization")?.replace("Bearer ", ""))) {
      return new HttpResponse(null, { status: 401 });
    }

    const query = new URL(request.url).searchParams;
    if (query.get("type") === "1") return HttpResponse.json(MOCK_PROVINCES);
    if (query.get("type") === "2") {
      const parentId = Number(query.get("parentId"));
      if (!query.get("parentId") || Number.isNaN(parentId)) {
        return problem(400, "شناسه استان الزامی است.", "BaseInfo.Invalid");
      }
      return HttpResponse.json(MOCK_CITIES[parentId] ?? []);
    }
    return problem(400, "نوع معتبر نیست.", "BaseInfo.Invalid");
  }),
];
