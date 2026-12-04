"use client";

import { Button } from "@repo/ui/components/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@repo/ui/components/dropdown-menu";
import { Spinner } from "@repo/ui/components/spinner";
import {
  BanIcon,
  CopyIcon,
  MoreHorizontalIcon,
  RefreshCwIcon,
  Trash2Icon,
  Undo2Icon,
  type LucideIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { useInviteActions } from "../hooks/use-invite-actions";
import type { InviteAction } from "../invite-actions";
import type { InviteLink } from "../schemas/invite.schema";

const ICONS: Record<InviteAction, LucideIcon> = {
  cancel: BanIcon,
  undoCancel: Undo2Icon,
  renew: RefreshCwIcon,
  delete: Trash2Icon,
  restore: Undo2Icon,
};

type InviteRowActionsProps = {
  link: InviteLink;
  actions: ReturnType<typeof useInviteActions>;
};

/** The «عملیات» cell: one ⋯ menu with «کپی لینک» (active links) and the actions the row's status allows. */
export function InviteRowActions({ link, actions }: InviteRowActionsProps) {
  const t = useTranslations("ClientInvites");
  const isPending = actions.pendingId === link.id;
  const available = actions.actionsFor(link);

  return (
    <div className="flex justify-end" data-testid="row-actions">
      <DropdownMenu>
        <DropdownMenuTrigger
          render={
            <Button
              size="icon-sm"
              variant="outline"
              disabled={isPending}
              aria-label={t("actions.menu")}
            />
          }
        >
          {isPending ? <Spinner /> : <MoreHorizontalIcon />}
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end">
          {link.status === "active" && (
            <>
              <DropdownMenuItem onClick={() => actions.copy(link)}>
                <CopyIcon />
                {t("actions.copy")}
              </DropdownMenuItem>
              <DropdownMenuSeparator />
            </>
          )}
          {available.map((action) => {
            const Icon = ICONS[action];
            return (
              <DropdownMenuItem
                key={action}
                variant={action === "delete" ? "destructive" : "default"}
                onClick={() => actions.manage(link, action)}
              >
                <Icon />
                {t(`actions.${action}`)}
              </DropdownMenuItem>
            );
          })}
        </DropdownMenuContent>
      </DropdownMenu>
    </div>
  );
}
