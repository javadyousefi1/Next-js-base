"use client";

import { Card, CardContent } from "@repo/ui/components/card";
import { Skeleton } from "@repo/ui/components/skeleton";
import { useTranslations } from "next-intl";

import { useAiUsageSummary } from "../hooks/use-ai-usage-summary";

/** Totals over the table's filters: calls, cost, tokens, duration, then by status and by model. */
export function AiUsageSummary() {
  const t = useTranslations("AiCalls.summary");
  const summary = useAiUsageSummary();

  if (summary.isPending) {
    return (
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[0, 1, 2, 3].map((index) => (
          <Skeleton key={index} className="h-24 rounded-xl" />
        ))}
      </div>
    );
  }
  if (summary.error) {
    return <p className="text-sm text-destructive">{t("error")}</p>;
  }

  return (
    <div className="flex flex-col gap-4">
      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {summary.cards.map((card) => (
          <Card key={card.id}>
            <CardContent className="flex flex-col gap-1">
              <span className="text-sm text-muted-foreground">{card.label}</span>
              <span dir="ltr" className="text-end font-heading text-2xl font-semibold tabular-nums">
                {card.value}
              </span>
              <span className="text-xs text-muted-foreground">{card.hint}</span>
            </CardContent>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardContent className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t("byStatus")}</h2>
            {summary.byStatus.length === 0 && (
              <span className="text-sm text-muted-foreground">{t("empty")}</span>
            )}
            {summary.byStatus.map((row) => (
              <div key={row.status} className="flex justify-between text-sm">
                <span>{row.label}</span>
                <span className="tabular-nums">{row.calls}</span>
              </div>
            ))}
          </CardContent>
        </Card>
        <Card>
          <CardContent className="flex flex-col gap-2">
            <h2 className="text-sm font-semibold">{t("byModel")}</h2>
            {summary.byModel.length === 0 && (
              <span className="text-sm text-muted-foreground">{t("empty")}</span>
            )}
            {summary.byModel.map((row) => (
              <div key={row.key} className="grid grid-cols-4 gap-2 text-sm">
                <span dir="ltr" className="col-span-1 truncate text-start font-mono text-xs">
                  {row.name}
                </span>
                <span className="tabular-nums">{t("modelCalls", { calls: row.calls })}</span>
                <span dir="ltr" className="text-end tabular-nums">
                  {row.cost}
                </span>
                <span className="text-end">{row.avgDuration}</span>
              </div>
            ))}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
