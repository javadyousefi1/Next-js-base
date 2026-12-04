"use client";

import { toPersianDigits } from "@repo/jalali";
import type { DataTableColumn } from "@repo/table/types";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import { clientInitial } from "../client-initial";
import type { useClientActions } from "../hooks/use-client-actions";
import type { Client } from "../schemas/client.schema";
import { ClientRowActions } from "./client-row-actions";

type ColumnsOptions = {
  actions: ReturnType<typeof useClientActions>;
  onOpen: (id: string) => void;
};

/** Same order as `CLIENTS_COLUMN_KEYS`. The API has no sorting. Empty cells show "—". */
export function useClientsColumns({ actions, onOpen }: ColumnsOptions): DataTableColumn<Client>[] {
  const t = useTranslations("Clients");

  return [
    {
      id: "client",
      header: t("columns.client"),
      cell: (client) => (
        <button
          type="button"
          className="flex max-w-full items-center gap-2.5 text-start font-medium underline-offset-4 hover:underline"
          onClick={() => onOpen(client.id)}
        >
          <Avatar className="size-8" aria-hidden>
            <AvatarFallback className="text-[13px] font-semibold">
              {clientInitial(client.displayName)}
            </AvatarFallback>
          </Avatar>
          <span className="truncate">{client.displayName}</span>
        </button>
      ),
    },
    {
      id: "nationalId",
      header: t("columns.nationalId"),
      cell: (client) => (
        <span className="text-foreground/85">
          {client.nationalId === null ? "—" : toPersianDigits(client.nationalId)}
        </span>
      ),
    },
    {
      id: "phoneNumber",
      header: t("columns.phoneNumber"),
      cell: (client) => (
        <span dir="ltr" className="text-foreground/85">
          {toPersianDigits(client.phoneNumber)}
        </span>
      ),
    },
    {
      id: "type",
      header: t("columns.type"),
      cell: (client) => (
        <Badge variant="secondary" className="h-[22px] rounded-md px-2">
          {t(`types.${client.type}`)}
        </Badge>
      ),
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (client) => (
        <span className="text-muted-foreground">{formatJalaliDate(client.createdAt)}</span>
      ),
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: (client) => <ClientRowActions client={client} actions={actions} onOpen={onOpen} />,
    },
  ];
}
