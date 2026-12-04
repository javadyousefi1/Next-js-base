import { describe, expect, test } from "bun:test";

import { NAV_GROUPS } from "@/config/navigation";

import { isActive, markActive } from "./nav-active";

describe("isActive", () => {
  test("the dashboard is active only on itself", () => {
    expect(isActive("/dashboard", "/dashboard")).toBe(true);
    expect(isActive("/users", "/dashboard")).toBe(false);
  });

  test("other pages are active on their subpages too", () => {
    expect(isActive("/users/42", "/users")).toBe(true);
    expect(isActive("/users-old", "/users")).toBe(false);
  });
});

const parent = (pathname: string) =>
  markActive(NAV_GROUPS, pathname)[0]?.items.find(
    (item) => "children" in item && item.labelKey === "catalogManagement",
  );

describe("markActive", () => {
  test("a parent is active when one of its children is", () => {
    expect(parent("/poses")?.isActive).toBe(true);
  });

  test("a parent is inactive on other pages", () => {
    expect(parent("/settings")?.isActive).toBe(false);
    expect(parent("/users")?.isActive).toBe(false);
  });

  test("only the matching child is active (models, poses, backgrounds, model poses, in that order)", () => {
    const children = parent("/poses");
    expect(children && "children" in children && children.children.map((c) => c.isActive)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });

  test("the backgrounds child is active on its page", () => {
    const item = parent("/backgrounds");
    expect(item && "children" in item && item.children.map((c) => c.isActive)).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });
});
