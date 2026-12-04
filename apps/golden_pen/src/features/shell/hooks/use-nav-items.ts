"use client";

import { NAV_GROUPS } from "@/config/navigation";
import { useSessionRoles } from "@/features/auth/hooks/use-session-roles";
import { usePathname } from "@/i18n/navigation";

import { markActive } from "../nav-active";
import { filterNavByRoles } from "../nav-roles";

/** Sidebar groups for the effective roles, with the active state of each item for the current (locale-less) pathname. */
export function useNavItems() {
  const { roles, isRealSuperAdmin } = useSessionRoles();
  // The lawyer APIs reject a token that has super-admin, so "view as lawyer" shows no lawyer pages.
  const navRoles = isRealSuperAdmin ? roles.filter((role) => role !== "lawyer") : roles;
  return markActive(filterNavByRoles(NAV_GROUPS, navRoles), usePathname());
}
