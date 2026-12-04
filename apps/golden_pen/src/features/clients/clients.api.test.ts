import { describe, expect, test } from "bun:test";

import {
  clientDetailResponse,
  clientsListResponse,
  isInvitationRequired,
  toBackendListQuery,
  toBackendProfile,
  toBackendSummaryQuery,
} from "./clients.api";
import type { ClientsListParams } from "./schemas/client.schema";

const NOW = new Date("2026-12-04T10:00:00Z");
const base: ClientsListParams = {
  page: 3,
  pageSize: 20,
  q: "",
  type: null,
  period: null,
  view: null,
};

describe("toBackendListQuery", () => {
  test("pageIndex is 1-based and unset filters are left out", () => {
    expect(toBackendListQuery(base, NOW)).toEqual({
      search: undefined,
      type: undefined,
      fromDate: undefined,
      isClientDeleted: undefined,
      pageIndex: 3,
      pageSize: 20,
    });
  });

  test("maps the search, type, period and the removed view", () => {
    const query = toBackendListQuery(
      { ...base, q: "احمدی", type: "2", period: "30", view: "removed" },
      NOW,
    );
    expect(query).toMatchObject({
      search: "احمدی",
      type: 2,
      fromDate: "2026-11-04",
      isClientDeleted: true,
    });
  });
});

describe("toBackendSummaryQuery", () => {
  test("has the filters but no paging", () => {
    const query = toBackendSummaryQuery({ q: "x", period: "7", view: null }, NOW);
    expect(query.search).toBe("x");
    expect(query.fromDate).toBe("2026-11-27");
    expect("pageIndex" in query).toBe(false);
  });
});

const backendClient = {
  id: "1",
  fullName: "مریم احمدی",
  phoneNumber: "09123456789",
  type: 1,
  displayName: "مریم احمدی",
  nationalId: "0072458813",
  companyNationalId: null,
  isClientDeleted: false,
};

describe("clientsListResponse", () => {
  test("treats null items as an empty page", () => {
    expect(clientsListResponse.parse({ items: null, totalCount: 0 })).toEqual({
      items: [],
      total: 0,
    });
  });

  test("a legal entity shows its company id", () => {
    const { items } = clientsListResponse.parse({
      items: [{ ...backendClient, type: 2, nationalId: null, companyNationalId: "10103456789" }],
      totalCount: 1,
    });
    expect(items[0]).toMatchObject({ type: 2, nationalId: "10103456789", email: null });
  });
});

describe("clientDetailResponse", () => {
  test("flattens info + client fields and keeps the identity status", () => {
    const detail = clientDetailResponse.parse({
      info: { id: "1", fullName: "مریم احمدی", phoneNumber: "09123456789", avatarUrl: null },
      identity: { statusType: 3 },
      type: 1,
      displayName: "مریم احمدی",
      nationalId: "0072458813",
      isClientDeleted: false,
    });
    expect(detail).toMatchObject({ id: "1", identityStatus: 3, nationalId: "0072458813" });
  });
});

describe("toBackendProfile", () => {
  test("sends the type as a number", () => {
    const profile = toBackendProfile({
      type: "2",
      displayName: "شرکت",
      nationalId: "10103456789",
      phoneNumber: "09123456789",
      email: null,
      address: null,
      referralSource: null,
      intakeSubject: null,
    });
    expect(profile.type).toBe(2);
  });
});

describe("isInvitationRequired", () => {
  test("reads the error code the BFF forwards", () => {
    const details = { message: "x", errors: [{ code: "Users.InvitationRequired", message: "x" }] };
    expect(isInvitationRequired({ details })).toBe(true);
    expect(isInvitationRequired({ details: { errors: [{ code: "Other" }] } })).toBe(false);
    expect(isInvitationRequired({ details: undefined })).toBe(false);
    expect(isInvitationRequired(null)).toBe(false);
  });
});
