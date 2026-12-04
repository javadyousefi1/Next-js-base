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

/** [name, type, age in days, removed]. 22 active + 3 removed clients of the lawyer; 5 are legal entities. */
const SEED: [string, 1 | 2, number, boolean][] = [
  ["تست موکل جواد", 1, 1, false],
  ["مریم احمدی", 1, 5, false],
  ["شرکت پارس تجارت آریا", 2, 18, false],
  ["علی رضایی", 1, 34, false],
  ["سارا کریمی", 1, 46, false],
  ["شرکت ساختمانی البرز", 2, 74, false],
  ["حسین موسوی", 1, 2, false],
  ["زهرا حسینی", 1, 3, false],
  ["محمد صادقی", 1, 8, false],
  ["فاطمه نوری", 1, 12, false],
  ["رضا جعفری", 1, 15, false],
  ["نرگس قاسمی", 1, 21, false],
  ["مؤسسه فرهنگی آیین", 2, 27, false],
  ["مهدی اکبری", 1, 40, false],
  ["الهام رحیمی", 1, 55, false],
  ["بهنام کاظمی", 1, 61, false],
  ["شرکت نوآوران پویا", 2, 80, false],
  ["پریسا شریفی", 1, 95, false],
  ["کامران فرهادی", 1, 110, false],
  ["لیلا ملکی", 1, 130, false],
  ["شرکت آبی گستر", 2, 150, false],
  ["سعید عباسی", 1, 170, false],
  ["شیرین حیدری", 1, 20, true],
  ["داود پاکزاد", 1, 90, true],
  ["شرکت کاسپین", 2, 120, true],
];

const pad = (value: number, length: number) => String(value).padStart(length, "0");

function seedClient([name, type, age, removed]: (typeof SEED)[number], index: number): MockClient {
  return {
    id: `30000000-0000-4000-8000-${pad(index + 1, 12)}`,
    type,
    displayName: name,
    phoneNumber: `0935${pad(1000 + index, 7)}`,
    email: null,
    nationalId: type === 1 ? pad(7_245_881 + index * 37, 10) : null,
    companyNationalId: type === 2 ? pad(10_103_456_789 + index * 11, 11) : null,
    address: null,
    referralSource: index % 3 === 0 ? "معرفی آشنایان" : null,
    intakeSubject: null,
    lawyerId: LAWYER_ID,
    createdAt: daysAgo(age),
    isClientDeleted: removed,
    clientDeletedAt: removed ? daysAgo(1) : null,
    identityStatus: index === 0 ? 3 : null,
  };
}

/** Newest first is applied by the list handler; creation order here. */
export const mockClients: MockClient[] = [
  ...SEED.map(seedClient),
  {
    ...seedClient(["موکل وکیل دیگر", 1, 3, false], 40),
    lawyerId: OTHER_LAWYER_ID,
  },
  {
    ...seedClient(["شرکت وکیل دیگر", 2, 4, false], 41),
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
  name?: [string, string];
  note?: string;
  usedBy?: string;
};

/** Newest first. 12 links: 4 active (2 generic), 3 used, 2 expired, 2 revoked, 1 deleted. */
const INVITE_SEED: InviteSeed[] = [
  { kind: "active", note: "آقای محمدی — معرفی از دفتر" },
  { kind: "active", name: ["بهاره", "نظری"], note: "پیگیری پرونده ملکی" },
  { kind: "used", name: ["مریم", "احمدی"], usedBy: "مریم احمدی", note: "دعوت خانم احمدی" },
  { kind: "active" },
  { kind: "expired", name: ["امیر", "قاسمی"] },
  { kind: "revoked", name: ["نرگس", "باقری"], note: "اشتباهی ساخته شد" },
  { kind: "used", usedBy: "حسین موسوی" },
  { kind: "active", name: ["رضا", "نوری"] },
  { kind: "expired" },
  { kind: "revoked" },
  { kind: "used", name: ["داود", "طاهری"], usedBy: "داود طاهری" },
  { kind: "deleted", name: ["الهام", "فرهادی"] },
];

function seedInvite(entry: InviteSeed, index: number): MockClientInvite {
  const token = `seed-invite-${index + 1}`;
  const isUsed = entry.kind === "used";
  return {
    id: `40000000-0000-4000-8000-${pad(index + 1, 12)}`,
    token,
    firstName: entry.name?.[0] ?? "",
    lastName: entry.name?.[1] ?? "",
    phoneNumber: entry.name ? `0913${pad(2000 + index, 7)}` : "",
    expiresAt: daysFromNow(entry.kind === "expired" ? -2 : 5),
    usedAt: isUsed ? daysAgo(index) : null,
    usedByName: isUsed ? (entry.usedBy ?? null) : null,
    revokedAt: entry.kind === "revoked" ? daysAgo(1) : null,
    createdAt: daysAgo(index + 1),
    lawyerId: LAWYER_ID,
    note: entry.note ?? null,
    isDeleted: entry.kind === "deleted",
  };
}

export const mockClientInvites: MockClientInvite[] = INVITE_SEED.map(seedInvite);

/** One more link of another lawyer: it must never show up. */
mockClientInvites.push({
  ...seedInvite({ kind: "active", name: ["غریبه", "مهمان"] }, 30),
  lawyerId: OTHER_LAWYER_ID,
});
