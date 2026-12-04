"use client";

import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { INVITE_STATUS_DOTS } from "../invite-status-tone";
import type { InviteStatus } from "../schemas/invite.schema";

/** An invite link's status: an outlined chip with a coloured dot. */
export function InviteStatusBadge({ status }: { status: InviteStatus }) {
  const t = useTranslations("ClientInvites.status");

  return (
    <span className="inline-flex h-[22px] items-center gap-1.5 rounded-md border border-input px-2 text-xs font-medium">
      <span className={cn("size-1.5 rounded-full", INVITE_STATUS_DOTS[status])} aria-hidden />
      {t(status)}
    </span>
  );
}
