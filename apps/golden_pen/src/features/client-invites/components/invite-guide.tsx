"use client";

import { Button } from "@repo/ui/components/button";
import { cn } from "@repo/ui/lib/utils";
import { LinkIcon, SendIcon, UserCheckIcon, XIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";

import { ROUTES } from "@/config/routes";
import { Link } from "@/i18n/navigation";

import { useInviteGuide } from "../hooks/use-invite-guide";

const STEP = "flex flex-col gap-2.5 rounded-[10px] border p-4";
const STEP_BORDER = "border-foreground/8 bg-background";
const ICON_BOX = "inline-flex size-9 items-center justify-center rounded-[9px]";

const renderClientsLink = (chunks: ReactNode) => (
  <Link href={ROUTES.clients} className="text-foreground hover:underline">
    {chunks}
  </Link>
);

/** The dismissible three-step explainer above the table: make a link, send it, the client appears in the list. */
export function InviteGuide() {
  const t = useTranslations("ClientInvites.guide");
  const guide = useInviteGuide();

  if (!guide.isVisible) return null;

  return (
    <section
      aria-label={t("label")}
      className="relative rounded-xl border bg-card px-6 py-5 text-sm"
    >
      <Button
        type="button"
        variant="ghost"
        size="icon-sm"
        className="absolute end-3 top-3 text-muted-foreground"
        aria-label={t("dismiss")}
        onClick={guide.dismiss}
      >
        <XIcon className="size-3.5" />
      </Button>
      <div className="flex flex-col gap-3.5">
        <div className="flex items-center gap-2 pe-9">
          <h2 className="font-bold">{t("title")}</h2>
          <span className="text-xs text-muted-foreground">{t("subtitle")}</span>
        </div>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(220px,1fr))] gap-3">
          <div className={cn(STEP, STEP_BORDER)}>
            <div className="flex items-center justify-between">
              <span className={cn(ICON_BOX, "bg-muted")}>
                <LinkIcon className="size-[18px]" aria-hidden />
              </span>
              <span className="text-xs text-muted-foreground">{t("step1")}</span>
            </div>
            <div>
              <div className="font-semibold">{t("makeTitle")}</div>
              <div className="text-[13px] text-muted-foreground">{t("makeText")}</div>
            </div>
            <Button
              type="button"
              variant="outline"
              className="h-[30px] self-start px-2.5 text-[13px]"
              onClick={guide.createLink}
            >
              {t("makeButton")}
            </Button>
          </div>
          <div className={cn(STEP, STEP_BORDER)}>
            <div className="flex items-center justify-between">
              <span className={cn(ICON_BOX, "bg-muted")}>
                <SendIcon className="size-[18px]" aria-hidden />
              </span>
              <span className="text-xs text-muted-foreground">{t("step2")}</span>
            </div>
            <div>
              <div className="font-semibold">{t("sendTitle")}</div>
              <div className="text-[13px] text-muted-foreground">{t("sendText")}</div>
            </div>
          </div>
          <div className={cn(STEP, "border-emerald-400/25 bg-emerald-400/[0.04]")}>
            <div className="flex items-center justify-between">
              <span className={cn(ICON_BOX, "bg-emerald-400/[0.14]")}>
                <UserCheckIcon className="size-[18px] text-emerald-400" aria-hidden />
              </span>
              <span className="text-xs text-muted-foreground">{t("step3")}</span>
            </div>
            <div>
              <div className="font-semibold">{t("joinTitle")}</div>
              <div className="text-[13px] text-muted-foreground">
                {t.rich("joinText", { list: renderClientsLink })}
              </div>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
