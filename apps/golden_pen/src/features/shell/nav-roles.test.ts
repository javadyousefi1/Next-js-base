import { describe, expect, test } from "bun:test";

import { UsersIcon } from "lucide-react";

import { NAV_GROUPS } from "@/config/navigation";
import { ROUTES } from "@/config/routes";

import { filterNavByRoles } from "./nav-roles";

const labels = (roles: string[]) =>
  filterNavByRoles(NAV_GROUPS, roles).flatMap((group) => group.items.map((item) => item.labelKey));

describe("filterNavByRoles", () => {
  test("a super-admin sees the user management group, not the clients group", () => {
    expect(labels(["super-admin"])).toEqual(["dashboard", "userManagement", "settings"]);
  });

  test("a lawyer sees the clients group, not the user management group", () => {
    expect(labels(["lawyer"])).toEqual(["dashboard", "clientsGroup", "settings"]);
  });

  test("unknown roles (session loading) see only the open items", () => {
    expect(labels([])).toEqual(["dashboard", "settings"]);
  });

  test("a parent without visible children is dropped", () => {
    const groups = [
      {
        labelKey: "main" as const,
        items: [
          {
            labelKey: "userManagement" as const,
            icon: UsersIcon,
            children: [
              { href: ROUTES.users, labelKey: "users" as const, icon: UsersIcon, roles: ["x"] },
            ],
          },
        ],
      },
    ];
    expect(filterNavByRoles(groups, ["lawyer"])).toEqual([]);
  });

  test("a group without visible items is dropped", () => {
    const groups = filterNavByRoles(NAV_GROUPS, ["super-admin"]);
    expect(groups.map((group) => group.labelKey)).toEqual(["main", "account"]);
  });
});
