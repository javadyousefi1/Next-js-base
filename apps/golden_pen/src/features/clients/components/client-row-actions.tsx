"use client";

import { Button } from "@repo/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Spinner } from "@repo/ui/components/spinner";
import { MoreHorizontalIcon, PencilIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { useClientActions } from "../hooks/use-client-actions";
import type { Client } from "../schemas/client.schema";

type ClientRowActionsProps = {
  client: Client;
  actions: ReturnType<typeof useClientActions>;
  onOpen: (id: string) => void;
};

/** The «عملیات» cell: one ⋯ menu — open (view and edit), and remove or (in the removed view) restore. */
export function ClientRowActions({ client, actions, onOpen }: ClientRowActionsProps) {
  const t = useTranslations("Clients");
  const isPending = actions.pendingId === client.id;

  return (
    <div className="flex justify-end" data-testid="row-actions">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="outline"
              disabled={isPending}
              aria-label={t("actions.menu", { name: client.displayName })}
            />
          }
        >
          {isPending ? <Spinner /> : <MoreHorizontalIcon />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          <DropdownMenuItem onClick={() => onOpen(client.id)}>
            <PencilIcon />
            {t("actions.open")}
          </DropdownMenuItem>
          {client.isClientDeleted ? (
            <DropdownMenuItem onClick={() => actions.restore(client)}>
              <Undo2Icon />
              {t("actions.restore")}
            </DropdownMenuItem>
          ) : (
            <DropdownMenuItem variant="destructive" onClick={() => void actions.remove(client)}>
              <Trash2Icon />
              {t("actions.remove")}
            </DropdownMenuItem>
          )}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
