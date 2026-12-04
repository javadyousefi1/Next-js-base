"use client";

import { Badge } from "@repo/ui/components/badge";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { INVITE_STATUS_TONES } from "../invite-status-tone";
import type { InviteStatus } from "../schemas/invite.schema";

/** An invite link's status as a coloured badge. */
export function InviteStatusBadge({ status }: { status: InviteStatus }) {
  const t = useTranslations("ClientInvites.status");

  return (
    <Badge className={cn("border-transparent", INVITE_STATUS_TONES[status])}>{t(status)}</Badge>
  );
}
