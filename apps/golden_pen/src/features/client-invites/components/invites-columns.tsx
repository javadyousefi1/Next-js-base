"use client";

import type { DataTableColumn } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import type { useInviteActions } from "../hooks/use-invite-actions";
import { daysLeft } from "../invite-status";
import type { InviteLink } from "../schemas/invite.schema";
import { CopyLinkButton } from "./copy-link-button";
import { InviteRowActions } from "./invite-row-actions";
import { InviteStatusBadge } from "./invite-status-badge";

type ColumnsOptions = { actions: ReturnType<typeof useInviteActions> };

/** Same order as `CLIENT_INVITES_COLUMN_KEYS`. The API has no sorting. Empty cells show "—". */
export function useInvitesColumns({ actions }: ColumnsOptions): DataTableColumn<InviteLink>[] {
  const t = useTranslations("ClientInvites");

  return [
    {
      id: "link",
      header: t("columns.link"),
      cell: (link) => (
        <div className="flex items-center gap-1">
          <span dir="ltr" className="max-w-40 truncate text-muted-foreground">
            {link.inviteUrl}
          </span>
          <CopyLinkButton url={link.inviteUrl} />
        </div>
      ),
    },
    {
      id: "invitee",
      header: t("columns.invitee"),
      cell: (link) =>
        link.firstName || link.phoneNumber ? (
          <div className="flex flex-col leading-tight">
            <span className="font-medium">{`${link.firstName} ${link.lastName}`.trim()}</span>
            <span dir="ltr" className="text-xs text-muted-foreground tabular-nums">
              {link.phoneNumber}
            </span>
          </div>
        ) : (
          <span className="text-muted-foreground">{t("generic")}</span>
        ),
    },
    {
      id: "note",
      header: t("columns.note"),
      cell: (link) => link.note ?? <span className="text-muted-foreground">{t("noNote")}</span>,
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (link) => formatJalaliDate(link.createdAt),
    },
    {
      id: "validity",
      header: t("columns.validity"),
      cell: (link) =>
        link.status === "active" ? t("daysLeft", { days: daysLeft(link.expiresAt) }) : "—",
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (link) => <InviteStatusBadge status={link.status} />,
    },
    {
      id: "usedBy",
      header: t("columns.usedBy"),
      cell: (link) => link.usedByName ?? "—",
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: (link) => <InviteRowActions link={link} actions={actions} />,
    },
  ];
}
