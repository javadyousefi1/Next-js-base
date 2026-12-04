import { describe, expect, test } from "bun:test";

import { inviteActionsFor } from "./invite-actions";

describe("inviteActionsFor", () => {
  test("an active link can be cancelled or deleted", () => {
    expect(inviteActionsFor("active")).toEqual(["cancel", "delete"]);
  });

  test("an expired link can be renewed, cancelled or deleted", () => {
    expect(inviteActionsFor("expired")).toEqual(["renew", "cancel", "delete"]);
  });

  test("a revoked link can be un-cancelled, renewed or deleted (never cancelled again)", () => {
    expect(inviteActionsFor("revoked")).toEqual(["undoCancel", "renew", "delete"]);
  });

  test("a used link can only be deleted", () => {
    expect(inviteActionsFor("used")).toEqual(["delete"]);
  });

  test("a deleted link can only be restored", () => {
    expect(inviteActionsFor("deleted")).toEqual(["restore"]);
  });
});
