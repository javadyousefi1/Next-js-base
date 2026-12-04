"use client";

import { Button } from "@repo/ui/components/button";
import { CheckIcon, CopyIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCopyLink } from "@/features/invite-links/hooks/use-copy-link";

/** Small ghost icon button that copies `url` to the clipboard (the link cell of the table). */
export function CopyLinkButton({ url }: { url: string }) {
  const t = useTranslations("ClientInvites");
  const link = useCopyLink(url);

  return (
    <Button
      type="button"
      variant="ghost"
      size="icon-sm"
      className="text-muted-foreground"
      aria-label={link.copied ? t("copied") : t("copy")}
      title={link.copied ? t("copied") : t("copy")}
      onClick={link.copy}
    >
      {link.copied ? <CheckIcon className="size-3.5" /> : <CopyIcon className="size-3.5" />}
    </Button>
  );
}
