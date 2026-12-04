"use client";

import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import { useClientsSummary } from "../hooks/use-clients-summary";
import { SUMMARY_CARD, SUMMARY_GRID } from "./clients-summary-layout";

/** The four cards above the table. Each one is a filter; the one that matches the table now is highlighted. */
export function ClientsSummary() {
  const t = useTranslations("Clients.summary");
  const summary = useClientsSummary();

  return (
    <div className="flex flex-col gap-2">
      <div className={SUMMARY_GRID} data-testid="clients-summary">
        {summary.cards.map((card) => (
          <button
            key={card.id}
            type="button"
            aria-pressed={card.selected}
            className={cn(
              SUMMARY_CARD,
              "cursor-pointer outline-none hover:border-muted-foreground/60 focus-visible:ring-3 focus-visible:ring-ring/50",
              card.selected && "border-muted-foreground hover:border-muted-foreground",
            )}
            onClick={card.onSelect}
          >
            <span className="flex items-center justify-between text-sm text-muted-foreground">
              {card.label}
              <card.icon className="size-4" aria-hidden />
            </span>
            {card.value === undefined && !summary.isError ? (
              <Skeleton className="h-9 w-14" />
            ) : (
              <span className="text-[28px] leading-[1.3] font-bold">{card.value ?? "—"}</span>
            )}
            <span className="text-xs text-muted-foreground">{card.hint}</span>
          </button>
        ))}
      </div>
      {summary.isError && (
        <button
          type="button"
          className="w-fit text-sm text-destructive underline"
          onClick={summary.retry}
        >
          {t("retry")}
        </button>
      )}
    </div>
  );
}
