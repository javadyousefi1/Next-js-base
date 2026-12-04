"use client";

import { useInterval } from "@repo/hooks/use-interval";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useRef, useState } from "react";

import { ROUTES } from "@/config/routes";
import { formatCount, formatDuration, formatUsd } from "@/features/ai-calls/ai-call-format";
import { useAiCallsListQuery } from "@/features/ai-calls/ai-calls.api";
import { generationArchiveHref } from "@/features/generations/generations.api";

import { useGenerationTestItemQuery } from "../generation-test.api";
import { generationTestSearchParams } from "../generation-test.search-params";
import type { GenerationTestItem } from "../schemas/generation-test.schema";

/** While the worker has the generation, ask again every this many seconds. */
const POLL_TICKS = 3;

const isPending = (status: GenerationTestItem["status"]) =>
  status === "queued" || status === "retrying";

/**
 * The followed test (`?item=`): the generation and its AI calls, polled until it is completed or
 * failed, with a running clock since it was requested.
 */
export function useGenerationTestRun() {
  const t = useTranslations("GenerationTest");
  const tStatus = useTranslations("CatalogItems.statuses");
  const tAiStatus = useTranslations("AiCalls.statuses");
  const tStrategy = useTranslations("Generations.strategies");
  const [{ item: id }, setQuery] = useQueryStates(generationTestSearchParams);
  const item = useGenerationTestItemQuery(id);
  const calls = useAiCallsListQuery(
    {
      page: 1,
      pageSize: 20,
      status: null,
      referenceType: "generation",
      provider: null,
      referenceId: id,
    },
    Boolean(id),
  );
  const [now, setNow] = useState(() => Date.now());

  const data = item.data;
  const pending = data ? isPending(data.status) : Boolean(id);
  // The clock ticks every second; the item and its calls are fetched every POLL_TICKS ticks.
  const ticks = useRef(0);
  useInterval(
    () => {
      setNow(Date.now());
      ticks.current += 1;
      if (ticks.current % POLL_TICKS !== 0) return;
      void item.refetch();
      void calls.refetch();
    },
    id && pending ? 1000 : null,
  );

  const elapsedMs = data ? Math.max(0, now - new Date(data.createdAt).getTime()) : 0;
  const failed = data?.status === "failed";

  return {
    id,
    isLoading: Boolean(id) && item.isPending,
    loadError: item.error ? t("run.loadError", { message: item.error.message }) : null,
    pending,
    status: data ? tStatus(data.status) : null,
    strategy: data ? t("run.strategy", { strategy: tStrategy(data.strategy) }) : null,
    statusVariant: badgeVariant(failed, pending),
    failureReason: data?.failureReason ?? null,
    resultUrl: data?.resultUrl ?? null,
    stats: data
      ? [
          { label: t("run.elapsed"), value: pending ? formatDuration(elapsedMs) : "—" },
          { label: t("run.aiCalls"), value: formatCount(data.aiCalls) },
          { label: t("run.aiDuration"), value: formatDuration(data.aiDurationMs) },
          { label: t("run.aiCost"), value: formatUsd(data.aiCostUsd) },
        ]
      : [],
    calls: (calls.data?.items ?? []).map((call) => ({
      id: call.id,
      model: call.model ?? call.provider,
      status: tAiStatus(call.status),
      succeeded: call.status === "succeeded",
      duration: formatDuration(call.durationMs),
      tokens: formatCount(call.totalTokens),
      cost: formatUsd(call.costUsd),
      error: call.errorMessage,
    })),
    archiveHref: id ? generationArchiveHref(id) : null,
    allCallsHref: { pathname: ROUTES.aiCalls, query: { referenceId: id ?? "" } },
    reset: () => void setQuery({ item: null }),
  };
}

/** The status badge's colour: red when failed, grey while waiting, primary when done. */
function badgeVariant(failed: boolean, pending: boolean): "destructive" | "secondary" | "default" {
  if (failed) return "destructive";
  return pending ? "secondary" : "default";
}
