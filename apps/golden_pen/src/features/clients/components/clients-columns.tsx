"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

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
          className="flex max-w-full items-center gap-2 text-start font-medium underline-offset-4 hover:underline"
          onClick={() => onOpen(client.id)}
        >
          <Avatar className="size-7" aria-hidden>
            <AvatarFallback className="text-xs">{client.displayName.slice(0, 1)}</AvatarFallback>
          </Avatar>
          <span className="truncate">{client.displayName}</span>
        </button>
      ),
    },
    {
      id: "nationalId",
      header: t("columns.nationalId"),
      cell: (client) => (
        <span dir="ltr" className="tabular-nums">
          {client.nationalId ?? "—"}
        </span>
      ),
    },
    {
      id: "phoneNumber",
      header: t("columns.phoneNumber"),
      cell: (client) => (
        <span dir="ltr" className="tabular-nums">
          {client.phoneNumber}
        </span>
      ),
    },
    {
      id: "type",
      header: t("columns.type"),
      cell: (client) => (
        <Badge variant={client.type === 1 ? "secondary" : "outline"}>
          {t(`types.${client.type}`)}
        </Badge>
      ),
    },
    {
      id: "createdAt",
      header: t("columns.createdAt"),
      cell: (client) => formatJalaliDate(client.createdAt),
    },
    {
      id: "actions",
      header: t("columns.actions"),
      cell: (client) => <ClientRowActions client={client} actions={actions} onOpen={onOpen} />,
    },
  ];
}
