import { http, HttpResponse } from "msw/http";
import { delay } from "msw/utils/delay";

import {
  INVITES_ENDPOINT,
  INVITES_SUMMARY_ENDPOINT,
} from "@/features/client-invites/client-invites.api";
import { inviteStatusOf } from "@/features/client-invites/invite-status";
import { CLIENTS_ENDPOINT, CLIENTS_SUMMARY_ENDPOINT } from "@/features/clients/clients.api";

import {
  clientListItem,
  DEFAULT_INVITE_DAYS,
  DESIGN_TODAY,
  findClient,
  inviteUrlOf,
  isPhoneTaken,
  mockClientInvites,
  mockClients,
  type MockClient,
  type MockClientInvite,
} from "./clients-data";
import { callerOf, problem, RESPONSE_DELAY_MS, url } from "./mock-helpers";

/**
 * MSW handlers of the lawyer API (spec `frontend-api.md` §4 and §5): clients and client invite
 * links, scoped to the bearer lawyer. A token without `lawyer`, or one that also has `super-admin`,
 * is rejected (403), like the real backend.
 */

const DAY_MS = 86_400_000;
const PROFILE_PHONE = /^09\d{9}$/;
const CLIENT_PHONE = /^0\d{10}$/;

/** The lawyer behind the request, or the error response (401 no / bad token, 403 not a lawyer). */
function lawyerOrError(request: Request) {
  const caller = callerOf(request);
  if (!caller) return { error: new HttpResponse(null, { status: 401 }) };
  if (!caller.roles.includes("lawyer") || caller.roles.includes("super-admin")) {
    return { error: problem(403, "دسترسی لازم را ندارید.", "Auth.Forbidden") };
  }
  return { lawyer: caller };
}

const ownClients = (lawyerId: string) =>
  mockClients.filter((client) => client.lawyerId === lawyerId);

/** The list / summary filters of `GET /users` (`isClientDeleted` defaults to false). */
function filterClients(lawyerId: string, query: URLSearchParams) {
  const search = query.get("search")?.trim();
  const type = query.get("type");
  const fromDate = query.get("fromDate");
  const deleted = query.get("isClientDeleted") === "true";
  // The seeded dates are drawn for `DESIGN_TODAY`: a relative `fromDate` ("last 30 days") moves back by the same distance.
  const from = fromDate ? Date.parse(fromDate) - (Date.now() - DESIGN_TODAY) : null;

  return ownClients(lawyerId).filter(
    (client) =>
      client.isClientDeleted === deleted &&
      (!search ||
        [client.displayName, client.phoneNumber, client.nationalId, client.companyNationalId].some(
          (value) => value?.includes(search),
        )) &&
      (!type || client.type === Number(type)) &&
      (from === null || Date.parse(client.createdAt) >= from),
  );
}

const newestFirst = (a: { createdAt: string }, b: { createdAt: string }) =>
  Date.parse(b.createdAt) - Date.parse(a.createdAt);

type ProfileBody = {
  type?: number;
  displayName?: string;
  nationalId?: string;
  phoneNumber?: string;
  email?: string | null;
  address?: string | null;
  referralSource?: string | null;
  intakeSubject?: string | null;
};

/** The `ClientProfile` rules the mock enforces (the backend validates more). */
function profileError(profile: ProfileBody | undefined) {
  if (!profile || (profile.type !== 1 && profile.type !== 2)) {
    return problem(400, "نوع موکل معتبر نیست.", "Users.Invalid");
  }
  if (!profile.displayName?.trim() || !profile.nationalId || !profile.phoneNumber) {
    return problem(400, "نام، کد ملی و شماره تماس الزامی است.", "Users.Invalid");
  }
  if (!CLIENT_PHONE.test(profile.phoneNumber)) {
    return problem(400, "شماره تماس معتبر نیست.", "Users.Invalid");
  }
  return null;
}

function applyProfile(client: MockClient, profile: ProfileBody) {
  client.type = profile.type === 2 ? 2 : 1;
  client.displayName = profile.displayName?.trim() ?? client.displayName;
  client.phoneNumber = profile.phoneNumber ?? client.phoneNumber;
  client.nationalId = client.type === 1 ? (profile.nationalId ?? null) : null;
  client.companyNationalId = client.type === 2 ? (profile.nationalId ?? null) : null;
  client.email = profile.email || null;
  client.address = profile.address || null;
  client.referralSource = profile.referralSource || null;
  client.intakeSubject = profile.intakeSubject || null;
}

/** Statuses of the invite list filter: 1 Active, 2 Used, 3 Expired, 4 Revoked, 5 Expired or revoked, not used. */
const INVITE_STATUS_FILTERS: Record<number, (status: string) => boolean> = {
  1: (status) => status === "active",
  2: (status) => status === "used",
  3: (status) => status === "expired",
  4: (status) => status === "revoked",
  5: (status) => status === "expired" || status === "revoked",
};

const inviteFields = (invite: MockClientInvite) => ({
  isValid: invite.revokedAt === null && Date.parse(invite.expiresAt) > Date.now(),
  usedAt: invite.usedAt,
  revokedAt: invite.revokedAt,
  expiresAt: invite.expiresAt,
  isDeleted: invite.isDeleted,
});

const statusOf = (invite: MockClientInvite) => inviteStatusOf(inviteFields(invite));

/** An invite as an `InviteLink` of `GET /user-invite-links`. */
function inviteItem(invite: MockClientInvite) {
  return {
    id: invite.id,
    token: invite.token,
    inviteUrl: inviteUrlOf(invite.token),
    firstName: invite.firstName,
    lastName: invite.lastName,
    phoneNumber: invite.phoneNumber,
    expiresAt: invite.expiresAt,
    usedAt: invite.usedAt,
    isValid: inviteFields(invite).isValid,
    createdAt: invite.createdAt,
    lawyerId: invite.lawyerId,
    note: invite.note,
    revokedAt: invite.revokedAt,
    createdBy: { id: invite.lawyerId, name: "وکیل نمونه", phoneNumber: null, avatarUrl: null },
    usedBy: invite.usedAt
      ? { id: null, name: invite.usedByName, phoneNumber: null, avatarUrl: null }
      : null,
    isDeleted: invite.isDeleted,
  };
}

const ownInvites = (lawyerId: string) =>
  mockClientInvites.filter((invite) => invite.lawyerId === lawyerId).toSorted(newestFirst);

/** `rqType` of `PUT /user-invite-links/{id}/manage` → whether the link's state allows it, and the change. */
const INVITE_TRANSITIONS: Record<
  number,
  { allowed: (invite: MockClientInvite) => boolean; apply: (invite: MockClientInvite) => void }
> = {
  1: {
    allowed: (invite) => !invite.usedAt && !invite.revokedAt,
    apply: (invite) => void (invite.revokedAt = new Date().toISOString()),
  },
  2: {
    allowed: (invite) => !invite.usedAt && invite.revokedAt !== null,
    apply: (invite) => void (invite.revokedAt = null),
  },
  3: {
    allowed: (invite) =>
      !invite.usedAt && (invite.revokedAt !== null || statusOf(invite) === "expired"),
    apply: (invite) => {
      invite.revokedAt = null;
      invite.expiresAt = new Date(Date.now() + DEFAULT_INVITE_DAYS * DAY_MS).toISOString();
    },
  },
  4: { allowed: (invite) => !invite.isDeleted, apply: (invite) => void (invite.isDeleted = true) },
  5: { allowed: (invite) => invite.isDeleted, apply: (invite) => void (invite.isDeleted = false) },
};

export const clientsHandlers = [
  http.get(url(CLIENTS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const query = new URL(request.url).searchParams;
    const pageIndex = Number(query.get("pageIndex") ?? 1);
    const pageSize = Number(query.get("pageSize") ?? 20);
    const matches = filterClients(lawyer.id, query).toSorted(newestFirst);
    const start = (pageIndex - 1) * pageSize;

    return HttpResponse.json({
      items: matches.slice(start, start + pageSize).map(clientListItem),
      totalCount: matches.length,
    });
  }),

  http.get(url(CLIENTS_SUMMARY_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const matches = filterClients(lawyer.id, new URL(request.url).searchParams);
    const since = DESIGN_TODAY - 30 * DAY_MS;
    return HttpResponse.json({
      total: matches.length,
      new30Days: matches.filter((client) => Date.parse(client.createdAt) >= since).length,
      individual: matches.filter((client) => client.type === 1).length,
      legalEntity: matches.filter((client) => client.type === 2).length,
    });
  }),

  http.post(url(CLIENTS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const profile = (await request.json()) as ProfileBody;
    const invalid = profileError(profile);
    if (invalid) return invalid;
    if (profile.phoneNumber && isPhoneTaken(profile.phoneNumber)) {
      return problem(
        409,
        "این شماره قبلاً حساب کاربری دارد. برای او لینک دعوت بسازید.",
        "Users.InvitationRequired",
      );
    }

    const client: MockClient = {
      id: crypto.randomUUID(),
      type: 1,
      displayName: "",
      phoneNumber: "",
      email: null,
      nationalId: null,
      companyNationalId: null,
      address: null,
      referralSource: null,
      intakeSubject: null,
      lawyerId: lawyer.id,
      createdAt: new Date().toISOString(),
      isClientDeleted: false,
      clientDeletedAt: null,
      identityStatus: null,
    };
    applyProfile(client, profile);
    mockClients.push(client);
    return HttpResponse.json(client.id);
  }),

  http.put(url(CLIENTS_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const body = (await request.json()) as {
      type?: number;
      userId?: string;
      profile?: ProfileBody;
    };
    if (body.type !== 3) return problem(400, "نوع به‌روزرسانی معتبر نیست.", "Users.Invalid");
    const client = body.userId ? findClient(body.userId) : undefined;
    if (!client || client.lawyerId !== lawyer.id) {
      return problem(404, "موکل پیدا نشد.", "Users.NotFound");
    }
    const invalid = profileError(body.profile);
    if (invalid) return invalid;
    const phone = body.profile?.phoneNumber;
    if (phone && phone !== client.phoneNumber && isPhoneTaken(phone)) {
      return problem(409, "این شماره موبایل قبلاً ثبت شده است.", "Users.Conflict");
    }

    applyProfile(client, body.profile ?? {});
    return new HttpResponse(null, { status: 204 });
  }),

  http.put(url(`${CLIENTS_ENDPOINT}/:userId/manage`), async ({ request, params }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const client = findClient(String(params.userId));
    if (!client || client.lawyerId !== lawyer.id) {
      return problem(404, "موکل پیدا نشد.", "Users.NotFound");
    }
    const { rqType } = (await request.json()) as { rqType?: number };
    if (rqType === 1 && !client.isClientDeleted) {
      client.isClientDeleted = true;
      client.clientDeletedAt = new Date().toISOString();
    } else if (rqType === 2 && client.isClientDeleted) {
      client.isClientDeleted = false;
      client.clientDeletedAt = null;
    } else {
      return problem(409, "این عملیات در وضعیت فعلی موکل ممکن نیست.", "Users.InvalidTransition");
    }
    return new HttpResponse(null, { status: 204 });
  }),

  http.get(url(INVITES_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const query = new URL(request.url).searchParams;
    const pageIndex = Number(query.get("pageIndex") ?? 1);
    const pageSize = Number(query.get("pageSize") ?? 20);
    const status = query.get("status");
    const isUsed = query.get("isUsed");
    const includeDeleted = query.get("includeDeleted") === "true";
    const searchKey = query.get("SearchKey")?.trim();

    const matches = ownInvites(lawyer.id).filter((invite) => {
      const current = statusOf(invite);
      return (
        (includeDeleted || !invite.isDeleted) &&
        (!searchKey ||
          [invite.note, invite.usedByName].some((value) => value?.includes(searchKey))) &&
        (!status || INVITE_STATUS_FILTERS[Number(status)]?.(current)) &&
        (isUsed === null || (invite.usedAt !== null) === (isUsed === "true"))
      );
    });
    const start = (pageIndex - 1) * pageSize;

    return HttpResponse.json({
      items: matches.slice(start, start + pageSize).map(inviteItem),
      totalCount: matches.length,
    });
  }),

  http.get(url(INVITES_SUMMARY_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const statuses = ownInvites(lawyer.id)
      .filter((invite) => !invite.isDeleted)
      .map(statusOf);
    const count = (status: string) => statuses.filter((current) => current === status).length;
    return HttpResponse.json({
      total: statuses.length,
      active: count("active"),
      used: count("used"),
      expired: count("expired"),
      revoked: count("revoked"),
      expiredAndRevoked: count("expired") + count("revoked"),
    });
  }),

  http.post(url(INVITES_ENDPOINT), async ({ request }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const body = (await request.json()) as {
      firstName?: string | null;
      lastName?: string | null;
      phoneNumber?: string | null;
      expiresInDays?: number | null;
      note?: string | null;
      lawyerId?: string;
    };
    if (body.lawyerId && body.lawyerId !== lawyer.id) {
      return problem(403, "دسترسی لازم را ندارید.", "Invitations.Forbidden");
    }
    if (body.phoneNumber && !body.firstName) {
      return problem(400, "برای لینک اختصاصی، نام الزامی است.", "Invitations.Invalid");
    }
    if (body.phoneNumber && !PROFILE_PHONE.test(body.phoneNumber)) {
      return problem(400, "شماره موبایل معتبر نیست.", "Invitations.Invalid");
    }
    const days = body.expiresInDays ?? DEFAULT_INVITE_DAYS;
    if (!Number.isInteger(days) || days < 1 || days > 90) {
      return problem(400, "مدت اعتبار باید بین ۱ تا ۹۰ روز باشد.", "Invitations.Invalid");
    }
    if (body.note && body.note.length > 2000) {
      return problem(400, "یادداشت حداکثر ۲۰۰۰ نویسه است.", "Invitations.Invalid");
    }
    // One active link per phone number.
    const hasActive =
      body.phoneNumber &&
      ownInvites(lawyer.id).some(
        (invite) => invite.phoneNumber === body.phoneNumber && statusOf(invite) === "active",
      );
    if (hasActive) {
      return problem(
        409,
        "برای این شماره یک لینک دعوت فعال وجود دارد.",
        "Invitations.AlreadyExists",
      );
    }

    const token = crypto.randomUUID().replaceAll("-", "");
    const invite: MockClientInvite = {
      id: crypto.randomUUID(),
      token,
      firstName: body.firstName ?? "",
      lastName: body.lastName ?? "",
      phoneNumber: body.phoneNumber ?? "",
      expiresAt: new Date(Date.now() + days * DAY_MS).toISOString(),
      usedAt: null,
      usedByName: null,
      revokedAt: null,
      createdAt: new Date().toISOString(),
      lawyerId: lawyer.id,
      note: body.note || null,
      isDeleted: false,
    };
    mockClientInvites.push(invite);

    return HttpResponse.json({
      id: invite.id,
      token,
      inviteUrl: inviteUrlOf(token),
      expiresAt: invite.expiresAt,
      firstName: invite.firstName,
      lastName: invite.lastName,
      phoneNumber: invite.phoneNumber,
      lawyerId: invite.lawyerId,
      note: invite.note,
      createdBy: lawyer.id,
    });
  }),

  http.put(url(`${INVITES_ENDPOINT}/:id/manage`), async ({ request, params }) => {
    await delay(RESPONSE_DELAY_MS);
    const { lawyer, error } = lawyerOrError(request);
    if (!lawyer) return error;

    const invite = mockClientInvites.find((candidate) => candidate.id === params.id);
    if (!invite || invite.lawyerId !== lawyer.id) {
      return problem(404, "لینک دعوت پیدا نشد.", "Invitations.NotFound");
    }
    const { rqType } = (await request.json()) as { rqType?: number };
    const transition = rqType === undefined ? undefined : INVITE_TRANSITIONS[rqType];
    if (!transition) return problem(400, "عملیات معتبر نیست.", "Invitations.Invalid");
    if (!transition.allowed(invite)) {
      return problem(
        409,
        "این عملیات در وضعیت فعلی لینک ممکن نیست.",
        "Invitations.InvalidTransition",
      );
    }
    transition.apply(invite);
    return new HttpResponse(null, { status: 204 });
  }),
];
