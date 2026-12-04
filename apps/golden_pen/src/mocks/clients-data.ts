import { db } from "./db";

/**
 * In-memory clients and client invite links of the lawyer API (`/users`, `/user-invite-links`;
 * development + e2e only). They belong to the seeded lawyer (`db.users[1]`); two clients belong
 * to another lawyer and are never listed. Created / changed items stay until the server restarts.
 */

const DAY_MS = 86_400_000;
const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS).toISOString();
const daysFromNow = (days: number) => new Date(Date.now() + days * DAY_MS).toISOString();

export const LAWYER_ID = db.users[1]?.id ?? "";
export const OTHER_LAWYER_ID = "00000000-0000-4000-8000-0000000000aa";

export type MockClient = {
  id: string;
  type: 1 | 2;
  displayName: string;
  phoneNumber: string;
  email: string | null;
  nationalId: string | null;
  companyNationalId: string | null;
  address: string | null;
  referralSource: string | null;
  intakeSubject: string | null;
  lawyerId: string;
  createdAt: string;
  isClientDeleted: boolean;
  clientDeletedAt: string | null;
  /** Identity status of the client (`null`: none). */
  identityStatus: number | null;
};

/**
 * The clients of the design (Persian dates 1405/08/14 … 1405/06/02 as Gregorian dates) and the
 * removed ones (listed only in the removed view). `DESIGN_TODAY` (1405/08/15) is the "today" the
 * dates were drawn for: the handlers shift relative filters ("new in the last 30 days") by the
 * distance between it and now, so the summary reads the same on any day.
 */
export const DESIGN_TODAY = Date.parse("2026-11-06T09:00:00Z");

type ClientSeed = {
  name: string;
  type: 1 | 2;
  nationalId: string;
  phoneNumber: string;
  createdAt: string;
  removed?: boolean;
};

const SEED: ClientSeed[] = [
  {
    name: "تست موکل جواد",
    type: 1,
    nationalId: "1234567890",
    phoneNumber: "09126868504",
    createdAt: "2026-11-05T09:00:00Z",
  },
  {
    name: "مریم احمدی",
    type: 1,
    nationalId: "0072458813",
    phoneNumber: "09354127780",
    createdAt: "2026-11-01T09:00:00Z",
  },
  {
    name: "شرکت پارس تجارت آریا",
    type: 2,
    nationalId: "10103456789",
    phoneNumber: "02188765432",
    createdAt: "2026-10-20T09:00:00Z",
  },
  {
    name: "علی رضایی",
    type: 1,
    nationalId: "0491234567",
    phoneNumber: "09123456789",
    createdAt: "2026-10-04T09:00:00Z",
  },
  {
    name: "سارا کریمی",
    type: 1,
    nationalId: "2280194536",
    phoneNumber: "09198765432",
    createdAt: "2026-09-21T09:00:00Z",
  },
  {
    name: "شرکت ساختمانی البرز",
    type: 2,
    nationalId: "14006782351",
    phoneNumber: "02632456789",
    createdAt: "2026-08-24T09:00:00Z",
  },
  {
    name: "شیرین حیدری",
    type: 1,
    nationalId: "0007246103",
    phoneNumber: "09350001001",
    createdAt: "2026-10-26T09:00:00Z",
    removed: true,
  },
  {
    name: "داود پاکزاد",
    type: 1,
    nationalId: "0007246140",
    phoneNumber: "09350001002",
    createdAt: "2026-08-07T09:00:00Z",
    removed: true,
  },
  {
    name: "شرکت کاسپین",
    type: 2,
    nationalId: "10103456811",
    phoneNumber: "09350001003",
    createdAt: "2026-07-08T09:00:00Z",
    removed: true,
  },
];

const pad = (value: number, length: number) => String(value).padStart(length, "0");

function seedClient(seed: ClientSeed, index: number): MockClient {
  const removed = seed.removed ?? false;
  return {
    id: `30000000-0000-4000-8000-${pad(index + 1, 12)}`,
    type: seed.type,
    displayName: seed.name,
    phoneNumber: seed.phoneNumber,
    email: null,
    nationalId: seed.type === 1 ? seed.nationalId : null,
    companyNationalId: seed.type === 2 ? seed.nationalId : null,
    address: null,
    referralSource: null,
    intakeSubject: null,
    lawyerId: LAWYER_ID,
    createdAt: seed.createdAt,
    isClientDeleted: removed,
    clientDeletedAt: removed ? daysAgo(1) : null,
    identityStatus: null,
  };
}

/** Newest first is applied by the list handler; creation order here. */
export const mockClients: MockClient[] = [
  ...SEED.map(seedClient),
  {
    ...seedClient(
      {
        name: "موکل وکیل دیگر",
        type: 1,
        nationalId: "0007246999",
        phoneNumber: "09350001040",
        createdAt: daysAgo(3),
      },
      40,
    ),
    lawyerId: OTHER_LAWYER_ID,
  },
  {
    ...seedClient(
      {
        name: "شرکت وکیل دیگر",
        type: 2,
        nationalId: "10103456999",
        phoneNumber: "09350001041",
        createdAt: daysAgo(4),
      },
      41,
    ),
    lawyerId: OTHER_LAWYER_ID,
  },
];

export const findClient = (id: string) => mockClients.find((client) => client.id === id);

/** Does any account or client already use this phone? */
export const isPhoneTaken = (phoneNumber: string) =>
  db.users.some((user) => user.phoneNumber === phoneNumber) ||
  mockClients.some((client) => client.phoneNumber === phoneNumber);

/** A client as a `ClientListItem` of `GET /users`. */
export function clientListItem(client: MockClient) {
  return {
    id: client.id,
    fullName: client.displayName,
    phoneNumber: client.phoneNumber,
    email: client.email,
    username: null,
    avatarUrl: null,
    isActive: true,
    isPhoneNumberVerified: false,
    identity: null,
    roles: ["client"],
    createdAt: client.createdAt,
    updatedAt: client.createdAt,
    type: client.type,
    displayName: client.displayName,
    nationalId: client.nationalId,
    companyNationalId: client.companyNationalId,
    address: client.address,
    referralSource: client.referralSource,
    intakeSubject: client.intakeSubject,
    lawyerId: client.lawyerId,
    lawyerAssignedAt: client.createdAt,
    isClientDeleted: client.isClientDeleted,
    sourceInviteId: null,
    clientDeletedAt: client.clientDeletedAt,
    clientDeletedBy: client.isClientDeleted ? client.lawyerId : null,
  };
}

/** A client as the `MeResponse` of `GET /users/me?userId=` (identity only with `includeIdentity`). */
export function clientMeResponse(client: MockClient, includeIdentity: boolean) {
  const item = clientListItem(client);
  return {
    info: {
      id: client.id,
      fullName: client.displayName,
      firstName: client.displayName.split(" ")[0] ?? "",
      lastName: client.displayName.split(" ").slice(1).join(" "),
      phoneNumber: client.phoneNumber,
      isPhoneNumberVerified: false,
      email: client.email,
      username: null,
      isActive: true,
      avatarUrl: null,
      roles: ["client"],
    },
    identity:
      includeIdentity && client.identityStatus !== null
        ? { statusType: client.identityStatus, documents: [] }
        : null,
    type: client.type,
    displayName: client.displayName,
    nationalId: client.nationalId,
    companyNationalId: client.companyNationalId,
    address: client.address,
    referralSource: client.referralSource,
    intakeSubject: client.intakeSubject,
    lawyerId: client.lawyerId,
    lawyerAssignedAt: item.lawyerAssignedAt,
    isClientDeleted: client.isClientDeleted,
    clientDeletedAt: client.clientDeletedAt,
    clientDeletedBy: item.clientDeletedBy,
    sourceInviteId: null,
  };
}

export type MockClientInvite = {
  id: string;
  token: string;
  firstName: string;
  lastName: string;
  phoneNumber: string;
  expiresAt: string;
  usedAt: string | null;
  usedByName: string | null;
  revokedAt: string | null;
  createdAt: string;
  lawyerId: string;
  note: string | null;
  isDeleted: boolean;
};

export const DEFAULT_INVITE_DAYS = 7;
export const inviteUrlOf = (token: string) => `https://goldenpenai.com/join/${token}`;

type InviteSeed = {
  kind: "active" | "used" | "expired" | "revoked" | "deleted";
  token: string;
  /** ISO date-time of the link's creation (the design's Persian dates as Gregorian dates). */
  createdAt: string;
  /** Days until it expires, from now (active links). */
  daysLeft?: number;
  note?: string;
  usedBy?: string;
};

/**
 * The links of the design: 2 active (5 days and 1 day left), 1 used, 1 expired, plus one deleted
 * link (listed only with «نمایش همراه با حذف‌شده‌ها»). Validity is relative to now, so it reads the
 * same on any day.
 */
const INVITE_SEED: InviteSeed[] = [
  {
    kind: "active",
    token: "k7m2p9qa",
    createdAt: "2026-11-04T09:00:00Z",
    daysLeft: 5,
    note: "آقای محمدی — معرفی از دفتر",
  },
  { kind: "active", token: "x3n8r1tz", createdAt: "2026-10-31T09:00:00Z", daysLeft: 1 },
  {
    kind: "used",
    token: "q9w4e7ty",
    createdAt: "2026-10-30T09:00:00Z",
    note: "دعوت خانم احمدی",
    usedBy: "مریم احمدی",
  },
  {
    kind: "expired",
    token: "b5v2c8xn",
    createdAt: "2026-10-12T09:00:00Z",
    note: "پیگیری پرونده ملکی",
  },
  { kind: "deleted", token: "d4l3t3d1", createdAt: "2026-10-10T09:00:00Z", note: "لینک حذف‌شده" },
];

function seedInvite(entry: InviteSeed, index: number): MockClientInvite {
  const isUsed = entry.kind === "used";
  const left = entry.kind === "expired" ? -2 : (entry.daysLeft ?? 5);
  return {
    id: `40000000-0000-4000-8000-${pad(index + 1, 12)}`,
    token: entry.token,
    firstName: "",
    lastName: "",
    phoneNumber: "",
    expiresAt: daysFromNow(left),
    usedAt: isUsed ? entry.createdAt : null,
    usedByName: isUsed ? (entry.usedBy ?? null) : null,
    revokedAt: entry.kind === "revoked" ? daysAgo(1) : null,
    createdAt: entry.createdAt,
    lawyerId: LAWYER_ID,
    note: entry.note ?? null,
    isDeleted: entry.kind === "deleted",
  };
}

export const mockClientInvites: MockClientInvite[] = INVITE_SEED.map(seedInvite);

/** One more link of another lawyer: it must never show up. */
mockClientInvites.push({
  ...seedInvite(
    { kind: "active", token: "0th3rl4w", createdAt: daysAgo(2), note: "لینک وکیل دیگر" },
    30,
  ),
  lawyerId: OTHER_LAWYER_ID,
});
