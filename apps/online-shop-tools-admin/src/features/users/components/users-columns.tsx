"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { UserXIcon, WalletIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ROUTES } from "@/config/routes";
import { Link } from "@/i18n/navigation";
import { formatJalaliDate } from "@/lib/format-date";

import { useUserActions } from "../hooks/use-user-actions";
import type { User } from "../schemas/user.schema";

/** The API has no sorting, so no column is sortable. Empty cells show "—". */
export function useUsersColumns(): DataTableColumn<User>[] {
  const t = useTranslations("Users");
  const actions = useUserActions();

  return [
    {
      id: "name",
      header: t("columns.name"),
      cell: (user) => <span className="font-medium">{user.name || "—"}</span>,
    },
    {
      id: "phone",
      header: t("columns.phone"),
      cell: (user) => (
        <span dir="ltr" className="tabular-nums">
          {user.phone}
        </span>
      ),
    },
    {
      id: "role",
      header: t("columns.role"),
      cell: (user) => (
        <Badge variant={user.role === "admin" ? "default" : "secondary"}>
          {t(`roles.${user.role}`)}
        </Badge>
      ),
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (user) => (
        <Badge variant={user.isVerified ? "default" : "outline"}>
          {user.isVerified ? t("verifications.verified") : t("verifications.unverified")}
        </Badge>
      ),
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (user) => formatJalaliDate(user.createdAt),
    },
    {
      id: "actions",
      header: "",
      cell: (user) => (
        <div className="flex items-center gap-1">
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("viewWallet")}
            render={<Link href={{ pathname: ROUTES.wallets, query: { userId: user.id } }} />}
          >
            <WalletIcon />
          </Button>
          <Button
            variant="ghost"
            size="icon-sm"
            aria-label={t("deactivate.action")}
            onClick={() => actions.deactivate(user)}
          >
            <UserXIcon />
          </Button>
        </div>
      ),
    },
  ];
}
