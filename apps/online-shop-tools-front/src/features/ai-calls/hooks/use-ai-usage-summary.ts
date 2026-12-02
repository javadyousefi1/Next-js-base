"use client";

import { useTableState } from "@repo/table/use-table-state";
import { useTranslations } from "next-intl";

import { formatCount, formatDuration, formatUsd } from "../ai-call-format";
import { useAiUsageSummaryQuery } from "../ai-calls.api";
import { aiCallsSearchParams } from "../ai-calls.search-params";

/** The summary cards above the AI calls table: totals over the same URL filters as the table. */
export function useAiUsageSummary() {
  const t = useTranslations("AiCalls");
  const { params } = useTableState(aiCallsSearchParams);
  const { status, referenceType, provider, referenceId } = params;
  const { data, isPending, error } = useAiUsageSummaryQuery({
    status,
    referenceType,
    provider,
    referenceId,
  });

  const cards = data
    ? [
        {
          id: "calls",
          label: t("summary.calls"),
          value: formatCount(data.calls),
          hint: t("summary.callsHint", {
            succeeded: formatCount(data.succeeded),
            failed: formatCount(data.failed),
          }),
        },
        {
          id: "cost",
          label: t("summary.cost"),
          value: formatUsd(data.costUsd),
          hint:
            data.unpricedCalls > 0
              ? t("summary.unpriced", { count: formatCount(data.unpricedCalls) })
              : t("summary.costHint"),
        },
        {
          id: "tokens",
          label: t("summary.tokens"),
          value: formatCount(data.totalTokens),
          hint: t("summary.tokensHint", {
            input: data.inputTokens.toLocaleString("fa-IR"),
            output: data.outputTokens.toLocaleString("fa-IR"),
          }),
        },
        {
          id: "duration",
          label: t("summary.duration"),
          value: formatDuration(data.avgDurationMs),
          hint: t("summary.durationHint", {
            p95: formatDuration(data.p95DurationMs),
            max: formatDuration(data.maxDurationMs),
          }),
        },
      ]
    : [];

  const byStatus = (data?.byStatus ?? []).map(({ status: value, calls }) => ({
    status: value,
    label: t(`statuses.${value}`),
    calls: formatCount(calls),
  }));

  const byModel = (data?.byModel ?? []).map((row) => ({
    key: `${row.provider}:${row.model ?? ""}`,
    name: row.model ?? row.provider,
    calls: formatCount(row.calls),
    cost: formatUsd(row.costUsd),
    avgDuration: formatDuration(row.avgDurationMs),
  }));

  return { isPending, error, cards, byStatus, byModel };
}
