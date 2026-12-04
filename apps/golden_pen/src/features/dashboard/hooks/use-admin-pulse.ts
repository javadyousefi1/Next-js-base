"use client";

import { useTranslations } from "next-intl";
import { createSerializer } from "nuqs/server";

import { ROUTES } from "@/config/routes";
import { inviteLinksSearchParams } from "@/features/invite-links/invite-links.search-params";

import { useDashboardCountQuery } from "../dashboard.api";
import { useDashboardAudience } from "./use-dashboard-audience";
import { useLawyerPulse } from "./use-lawyer-pulse";

const inviteLinksUrl = createSerializer(inviteLinksSearchParams);

/** The identity-requests page; its default tab is the requests waiting for review. */
export const IDENTITY_REQUESTS_HREF = ROUTES.identityRequests;
export const UNUSED_INVITE_LINKS_HREF = inviteLinksUrl(ROUTES.inviteLinks, { isUsed: "false" });

const numberFormat = new Intl.NumberFormat("fa-IR");

const format = (value: number | undefined) =>
  value === undefined ? undefined : numberFormat.format(value);

/**
 * The pulse's model: three stat cards (value `undefined` while loading). A super-admin gets the
 * back-office counts, a lawyer the clients / invite-links counts (same card sizes); `visible` is
 * false for the other roles.
 */
export function useAdminPulse() {
  const t = useTranslations("Dashboard.pulse");
  const { isAdmin: enabled, isLawyer, variant } = useDashboardAudience();
  const lawyerCards = useLawyerPulse(isLawyer);
  const users = useDashboardCountQuery({ count: "users" }, { enabled });
  const pending = useDashboardCountQuery({ count: "identityPending" }, { enabled });
  const requested = useDashboardCountQuery({ count: "identityRequested" }, { enabled });
  const unused = useDashboardCountQuery({ count: "inviteLinksUnused" }, { enabled });

  const pendingTotal =
    pending.data !== undefined && requested.data !== undefined
      ? pending.data + requested.data
      : undefined;

  const cards = [
    {
      id: "users" as const,
      kind: "users" as const,
      label: t("totalUsers"),
      value: format(users.data),
      isError: users.isError,
      retry: () => void users.refetch(),
      href: ROUTES.users,
    },
    {
      id: "identity" as const,
      kind: "identity" as const,
      label: t("pendingIdentity"),
      value: format(pendingTotal),
      isError: pending.isError || requested.isError,
      retry: () => {
        void pending.refetch();
        void requested.refetch();
      },
      href: IDENTITY_REQUESTS_HREF,
    },
    {
      id: "invite-links" as const,
      kind: "invite-links" as const,
      label: t("unusedInviteLinks"),
      value: format(unused.data),
      isError: unused.isError,
      retry: () => void unused.refetch(),
      href: UNUSED_INVITE_LINKS_HREF,
    },
  ];

  return { visible: variant !== "none", cards: variant === "lawyer" ? lawyerCards : cards };
}
