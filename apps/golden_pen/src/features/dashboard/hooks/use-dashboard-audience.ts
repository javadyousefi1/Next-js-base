"use client";

import { useSessionRoles } from "@/features/auth/hooks/use-session-roles";
import { SUPER_ADMIN_ROLE } from "@/features/users/schemas/user.schema";

/**
 * Which dashboard parts apply (effective roles): `admin` (back-office counts and shortcuts) for a
 * super-admin, `lawyer` (clients and invite links) for a lawyer, `none` for the other roles.
 * `variant` is `admin` while the session loads, so the usual page does not jump; each variant has
 * the same card sizes, and `isAdmin` / `isLawyer` (false while loading) gate the requests (a
 * lawyer's token is rejected by the back-office APIs and vice versa).
 */
export function useDashboardAudience() {
  const { roles, isRealSuperAdmin } = useSessionRoles();
  const isAdmin = roles.includes(SUPER_ADMIN_ROLE);
  // The lawyer APIs reject a token that has super-admin, so "view as lawyer" gets no lawyer part.
  const isLawyer = !isAdmin && !isRealSuperAdmin && roles.includes("lawyer");
  const isKnown = roles.length > 0;

  return {
    isAdmin,
    isLawyer,
    variant: isLawyer ? "lawyer" : isKnown && !isAdmin ? "none" : "admin",
  } as const;
}
