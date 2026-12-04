"use client";

import type { DataTableColumn } from "@repo/table/types";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import type { useInviteActions } from "../hooks/use-invite-actions";
import { shortInviteLink } from "../invite-link";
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
        <div
          className={cn(
            "inline-flex items-center gap-1.5",
            link.status !== "active" && "opacity-55",
          )}
        >
          <code
            dir="ltr"
            className="rounded-md border border-foreground/8 bg-card px-1.5 py-0.5 font-mono text-[13px] text-foreground/85"
          >
            {shortInviteLink(link.inviteUrl)}
          </code>
          {link.status === "active" && <CopyLinkButton url={link.inviteUrl} />}
        </div>
      ),
    },
    {
      id: "note",
      header: t("columns.note"),
      cell: (link) =>
        link.note ? (
          <span className="text-foreground/85">{link.note}</span>
        ) : (
          <span className="text-muted-foreground/85">{t("noNote")}</span>
        ),
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (link) => (
        <span className="text-muted-foreground">{formatJalaliDate(link.createdAt)}</span>
      ),
    },
    {
      id: "validity",
      header: t("columns.validity"),
      cell: (link) => {
        const days = daysLeft(link.expiresAt);
        return link.status === "active" ? (
          <span className={cn(days <= 1 ? "text-amber-400" : "text-foreground/85")}>
            {t("daysLeft", { days })}
          </span>
        ) : (
          <span className="text-foreground/85">—</span>
        );
      },
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (link) => <InviteStatusBadge status={link.status} />,
    },
    {
      id: "usedBy",
      header: t("columns.usedBy"),
      cell: (link) => <span className="text-foreground/85">{link.usedByName ?? "—"}</span>,
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: (link) => <InviteRowActions link={link} actions={actions} />,
    },
  ];
}
