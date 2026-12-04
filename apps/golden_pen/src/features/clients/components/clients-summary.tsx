"use client";

import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { useClientsSummary } from "../hooks/use-clients-summary";
import { SUMMARY_CARD, SUMMARY_GRID } from "./clients-summary-layout";

/** The four counts above the table; «اشخاص حقیقی» / «اشخاص حقوقی» filter the table by type. */
export function ClientsSummary() {
  const t = useTranslations("Clients.summary");
  const summary = useClientsSummary();

  return (
    <div className={SUMMARY_GRID} data-testid="clients-summary">
      {summary.cards.map((card) => {
        const content = (
          <>
            <span className="text-sm text-muted-foreground">{card.label}</span>
            {card.value === undefined ? (
              summary.isError ? (
                <button
                  type="button"
                  className="w-fit text-sm text-destructive underline"
                  onClick={summary.retry}
                >
                  {t("retry")}
                </button>
              ) : (
                <Skeleton className="h-7 w-14" />
              )
            ) : (
              <span className="text-2xl leading-7 font-semibold">{card.value}</span>
            )}
            <span className="truncate text-xs text-muted-foreground">{card.hint}</span>
          </>
        );

        return card.onToggle ? (
          <button
            key={card.id}
            type="button"
            aria-pressed={card.selected}
            className={cn(
              SUMMARY_CARD,
              "cursor-pointer outline-none hover:border-ring/50 focus-visible:ring-3 focus-visible:ring-ring/50",
              card.selected && "border-ring bg-muted/50",
            )}
            onClick={card.onToggle}
          >
            {content}
          </button>
        ) : (
          <div key={card.id} className={SUMMARY_CARD}>
            {content}
          </div>
        );
      })}
    </div>
  );
}
