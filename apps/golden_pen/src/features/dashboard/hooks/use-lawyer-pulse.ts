"use client";

import { useTranslations } from "next-intl";

import { ROUTES } from "@/config/routes";
import { useInviteSummaryQuery } from "@/features/client-invites/client-invites.api";
import { useClientsSummaryQuery } from "@/features/clients/clients.api";

const numberFormat = new Intl.NumberFormat("fa-IR");

const format = (value: number | undefined) =>
  value === undefined ? undefined : numberFormat.format(value);

const ALL_CLIENTS = { q: "", period: null, view: null } as const;

/** The lawyer's pulse: three stat cards (clients, new clients, active invite links); `enabled` gates the requests. */
export function useLawyerPulse(enabled: boolean) {
  const t = useTranslations("Dashboard.lawyerPulse");
  const clients = useClientsSummaryQuery(ALL_CLIENTS, { enabled });
  const invites = useInviteSummaryQuery({ enabled });

  return [
    {
      id: "clients" as const,
      kind: "users" as const,
      label: t("clients"),
      value: format(clients.data?.total),
      isError: clients.isError,
      retry: () => void clients.refetch(),
      href: ROUTES.clients,
    },
    {
      id: "new-clients" as const,
      kind: "users" as const,
      label: t("newClients"),
      value: format(clients.data?.new30Days),
      isError: clients.isError,
      retry: () => void clients.refetch(),
      href: ROUTES.clients,
    },
    {
      id: "active-invites" as const,
      kind: "invite-links" as const,
      label: t("activeInvites"),
      value: format(invites.data?.active),
      isError: invites.isError,
      retry: () => void invites.refetch(),
      href: ROUTES.clientInvites,
    },
  ];
}
