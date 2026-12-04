"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/card";
import { cn } from "@repo/ui/lib/utils";
import { ArrowUpLeftIcon, ZapIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { Link } from "@/i18n/navigation";

import { useQuickActions } from "../hooks/use-quick-actions";

const TILE =
  "group/tile relative flex flex-col items-start gap-2 rounded-xl border border-border/70 bg-muted/20 p-3 text-start sm:p-4 text-sm font-medium outline-none transition-all duration-200 hover:-translate-y-0.5 hover:border-ring/50 hover:bg-muted/60 hover:shadow-sm focus-visible:ring-3 focus-visible:ring-ring/50 motion-reduce:transition-none motion-reduce:hover:translate-y-0";
const PRIMARY_TILE = "border-transparent bg-primary text-primary-foreground hover:bg-primary/90";

/** Shortcuts of the signed-in role (see `useQuickActions`): modals open from tiles, pages from links. */
export function QuickActionsCard() {
  const t = useTranslations("Dashboard.actions");
  const quick = useQuickActions();

  if (!quick.visible) return null;

  return (
    <Card className="gap-5 rounded-2xl shadow-sm">
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ZapIcon className="size-4 text-muted-foreground" aria-hidden />
          {t("title")}
        </CardTitle>
      </CardHeader>
      <CardContent className="grid grid-cols-2 gap-3" data-testid="quick-actions">
        {quick.actions.map((action) => {
          const content = (
            <>
              <span
                className={cn(
                  "flex size-11 shrink-0 items-center justify-center rounded-xl",
                  action.primary
                    ? "bg-primary-foreground/15 text-primary-foreground"
                    : "bg-muted text-foreground",
                )}
                aria-hidden
              >
                <action.icon className="size-5" />
              </span>
              <span>{action.label}</span>
              <span
                className={cn(
                  "text-xs leading-6 font-normal",
                  action.primary ? "text-primary-foreground/75" : "text-muted-foreground",
                )}
              >
                {action.hint}
              </span>
              <ArrowUpLeftIcon
                className={cn(
                  "absolute end-4 top-4 size-4 transition-transform group-hover/tile:-translate-x-0.5 group-hover/tile:-translate-y-0.5 motion-reduce:transition-none",
                  action.primary ? "text-primary-foreground/70" : "text-muted-foreground",
                )}
                aria-hidden
              />
            </>
          );

          return action.href ? (
            <Link key={action.id} href={action.href} className={TILE}>
              {content}
            </Link>
          ) : (
            <button
              key={action.id}
              type="button"
              className={cn(TILE, action.primary && PRIMARY_TILE)}
              onClick={action.onClick}
            >
              {content}
            </button>
          );
        })}
      </CardContent>
    </Card>
  );
}
