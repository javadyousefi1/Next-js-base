"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useInviteDialog } from "../hooks/use-invite-dialog";

/** Page-header button that opens the create modal. */
export function InviteCreateButton() {
  const t = useTranslations("ClientInvites");
  const dialog = useInviteDialog();

  return (
    <Button size="lg" className="px-3.5 font-semibold" onClick={() => dialog.open()}>
      <PlusIcon data-icon="inline-start" />
      {t("create")}
    </Button>
  );
}
