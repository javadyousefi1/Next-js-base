"use client";

import { Button } from "@repo/ui/components/button";
import { DialogDescription, DialogHeader, DialogTitle } from "@repo/ui/components/dialog";
import { Input } from "@repo/ui/components/input";
import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCopyLink } from "@/features/invite-links/hooks/use-copy-link";

import { daysLeft } from "../invite-status";
import type { CreatedInvite } from "../schemas/invite.schema";

type InviteCreatedProps = {
  invite: CreatedInvite;
  onAnother: () => void;
};

/** Result step of the create modal: the new link, selectable and copyable. */
export function InviteCreated({ invite, onAnother }: InviteCreatedProps) {
  const t = useTranslations("ClientInvites");
  const close = useModalClose();
  const link = useCopyLink(invite.inviteUrl);

  return (
    <div className="flex flex-col gap-5">
      <DialogHeader className="items-center gap-1.5 pt-2 text-center">
        <span className="mb-1.5 flex size-11 items-center justify-center rounded-full bg-emerald-400/12">
          <CheckIcon className="size-5 text-emerald-400" strokeWidth={2.4} aria-hidden />
        </span>
        <DialogTitle className="text-lg leading-snug font-bold">
          {t("form.createdTitle")}
        </DialogTitle>
        <DialogDescription className="text-sm">
          {t("form.createdHint", { days: daysLeft(invite.expiresAt) })}
        </DialogDescription>
      </DialogHeader>
      <div className="flex gap-2">
        <Input
          readOnly
          dir="ltr"
          aria-label={t("form.linkLabel")}
          data-testid="created-invite-url"
          value={invite.inviteUrl}
          className="h-9 flex-1 bg-card font-mono text-[13px] select-all"
        />
        <Button
          type="button"
          size="lg"
          className="gap-1.5 px-3.5 font-semibold"
          onClick={link.copy}
        >
          {link.copied ? <CheckIcon /> : <CopyIcon />}
          {link.copied ? t("copied") : t("form.copy")}
        </Button>
      </div>
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="lg" className="px-4" onClick={onAnother}>
          {t("form.another")}
        </Button>
        <Button type="button" size="lg" className="px-4 font-semibold" onClick={() => close()}>
          {t("form.done")}
        </Button>
      </div>
    </div>
  );
}
