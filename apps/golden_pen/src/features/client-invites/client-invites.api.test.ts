import { describe, expect, test } from "bun:test";

import {
  createdInviteResponse,
  inviteLinksListResponse,
  toBackendCreateBody,
  toBackendListQuery,
} from "./client-invites.api";

const query = (status: "active" | "used" | "closed") =>
  toBackendListQuery({ page: 1, pageSize: 10, q: "", status, deleted: "included" });

describe("toBackendListQuery", () => {
  test("pageIndex is 1-based; no status, search or deleted filter send nothing extra", () => {
    expect(
      toBackendListQuery({ page: 2, pageSize: 10, q: "", status: null, deleted: null }),
    ).toEqual({
      pageIndex: 2,
      pageSize: 10,
      SearchKey: undefined,
      status: undefined,
      includeDeleted: undefined,
    });
  });

  test("the search becomes SearchKey", () => {
    const params = { page: 1, pageSize: 10, q: "احمدی", status: null, deleted: null } as const;
    expect(toBackendListQuery(params).SearchKey).toBe("احمدی");
  });

  test("maps the status filter to the API status and the deleted filter to includeDeleted", () => {
    expect(query("active")).toMatchObject({ status: 1, includeDeleted: true });
    expect(query("used").status).toBe(2);
    expect(query("closed").status).toBe(5);
  });
});

describe("toBackendCreateBody", () => {
  test("a generic link sends nothing", () => {
    expect(
      toBackendCreateBody({
        firstName: "",
        lastName: "",
        phoneNumber: "",
        expiresInDays: null,
        note: "",
      }),
    ).toEqual({
      firstName: undefined,
      lastName: undefined,
      phoneNumber: undefined,
      expiresInDays: undefined,
      note: undefined,
    });
  });

  test("never carries a lawyerId", () => {
    const body = toBackendCreateBody({
      firstName: "علی",
      lastName: "",
      phoneNumber: "09123456789",
      expiresInDays: 3,
      note: "x",
    });
    expect("lawyerId" in body).toBe(false);
    expect(body).toMatchObject({ firstName: "علی", expiresInDays: 3, note: "x" });
  });
});

const backendInvite = {
  id: "1",
  inviteUrl: "https://goldenpenai.com/join/t",
  firstName: "",
  lastName: "",
  phoneNumber: "",
  expiresAt: "2999-01-01T00:00:00Z",
  usedAt: null,
  isValid: true,
  createdAt: null,
  note: null,
  revokedAt: null,
  createdBy: null,
  usedBy: null,
  isDeleted: false,
};

const parse = (override: object) =>
  inviteLinksListResponse.parse({ items: [{ ...backendInvite, ...override }], totalCount: 1 })
    .items[0];

describe("inviteLinksListResponse", () => {
  test("treats null items as an empty page", () => {
    expect(inviteLinksListResponse.parse({ items: null, totalCount: 0 })).toEqual({
      items: [],
      total: 0,
    });
  });

  test("derives the status and reads the registrant's name", () => {
    expect(parse({})?.status).toBe("active");
    expect(parse({ revokedAt: "2026-01-01T00:00:00Z", isValid: false })?.status).toBe("revoked");
    expect(parse({ usedAt: "2026-01-01T00:00:00Z", usedBy: { name: "مریم" } })).toMatchObject({
      status: "used",
      usedByName: "مریم",
    });
    expect(parse({ isDeleted: true })?.status).toBe("deleted");
  });
});

describe("createdInviteResponse", () => {
  test("keeps the URL and the expiry", () => {
    expect(createdInviteResponse.parse({ ...backendInvite, token: "t", lawyerId: "l" })).toEqual({
      id: "1",
      inviteUrl: backendInvite.inviteUrl,
      expiresAt: backendInvite.expiresAt,
    });
  });
});
