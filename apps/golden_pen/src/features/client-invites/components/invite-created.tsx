"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";

import { CopyLinkButton } from "./copy-link-button";

type InviteCreatedProps = {
  inviteUrl: string;
  onAnother: () => void;
};

/** Result step of the create modal: the new link, selectable and copyable. */
export function InviteCreated({ inviteUrl, onAnother }: InviteCreatedProps) {
  const t = useTranslations("ClientInvites");
  const close = useModalClose();

  return (
    <div className="flex flex-col gap-4">
      <p className="text-sm font-medium">{t("form.createdTitle")}</p>
      <p className="text-sm text-muted-foreground">{t("form.createdHint")}</p>
      <div className="flex items-center gap-1 rounded-md border bg-muted/50 p-2">
        <span
          dir="ltr"
          data-testid="created-invite-url"
          className="min-w-0 flex-1 text-sm break-all select-all"
        >
          {inviteUrl}
        </span>
        <CopyLinkButton url={inviteUrl} />
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={onAnother}>
          {t("form.another")}
        </Button>
        <Button type="button" onClick={() => close()}>
          {t("form.done")}
        </Button>
      </DialogFooter>
    </div>
  );
}
