"use client";

import { useInterval } from "@repo/hooks/use-interval";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useRef, useState } from "react";

import { ROUTES } from "@/config/routes";
import { formatCount, formatDuration, formatUsd } from "@/features/ai-calls/ai-call-format";
import { useAiCallsListQuery } from "@/features/ai-calls/ai-calls.api";
import { catalogItemArchiveHref } from "@/features/catalog-items/catalog-items.api";

import { useCatalogTestItemQuery } from "../catalog-test.api";
import { catalogTestSearchParams } from "../catalog-test.search-params";
import { isPending, type CatalogTestItem } from "../schemas/catalog-test.schema";

/** While the worker has the item, ask again every this many seconds. */
const POLL_TICKS = 3;

/**
 * The followed test (`?item=`): the item and its AI calls, polled until the item is completed or
 * failed, with a running clock since it was requested.
 */
export function useCatalogTestRun() {
  const t = useTranslations("CatalogTest");
  const tStatus = useTranslations("CatalogItems.statuses");
  const tAiStatus = useTranslations("AiCalls.statuses");
  const tGarment = useTranslations("Garment");
  const [{ item: id }, setQuery] = useQueryStates(catalogTestSearchParams);
  const item = useCatalogTestItemQuery(id);
  const calls = useAiCallsListQuery(
    {
      page: 1,
      pageSize: 20,
      status: null,
      referenceType: "catalog_item",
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

  return {
    id,
    isLoading: Boolean(id) && item.isPending,
    loadError: item.error ? t("run.loadError", { message: item.error.message }) : null,
    pending,
    status: data ? tStatus(data.status) : null,
    garment: data?.garmentType
      ? [
          tGarment(`types.${data.garmentType}`),
          data.material && tGarment(`materials.${data.material}`),
          data.color?.name,
        ]
          .filter(Boolean)
          .join(" · ")
      : null,
    statusVariant: badgeVariant(data?.status, pending),
    failureReason: data?.failureReason ?? null,
    resultUrl: data?.resultUrl ?? null,
    originals: (data?.originals ?? []).map(({ view, url }) => ({
      view,
      label: t(`views.${view}`),
      url,
    })),
    panels: (data?.panels ?? []).map(({ view, url }) => ({ view, label: t(`views.${view}`), url })),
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
    archiveHref: id ? catalogItemArchiveHref(id) : null,
    allCallsHref: { pathname: ROUTES.aiCalls, query: { referenceId: id ?? "" } },
    reset: () => void setQuery({ item: null }),
  };
}

/** The status badge's colour: red when failed, grey while waiting, primary when done. */
function badgeVariant(
  status: CatalogTestItem["status"] | undefined,
  pending: boolean,
): "destructive" | "secondary" | "default" {
  if (status === "failed") return "destructive";
  return pending ? "secondary" : "default";
}
