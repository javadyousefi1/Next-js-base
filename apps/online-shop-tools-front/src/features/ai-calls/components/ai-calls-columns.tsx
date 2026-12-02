"use client";

import type { DataTableColumn } from "@repo/table/types";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { EyeIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import { formatCount, formatDuration, formatUsd } from "../ai-call-format";
import { useAiCallActions } from "../hooks/use-ai-call-actions";
import type { AiCall, AiCallStatus } from "../schemas/ai-call.schema";

const STATUS_VARIANT: Record<AiCallStatus, "default" | "secondary" | "destructive" | "outline"> = {
  succeeded: "default",
  rate_limited: "secondary",
  provider_error: "secondary",
  network_error: "secondary",
  quota_exceeded: "destructive",
  auth_error: "destructive",
  moderation_blocked: "outline",
  rejected: "outline",
  timed_out: "destructive",
  invalid_response: "destructive",
  error: "destructive",
};

export function useAiCallsColumns(): DataTableColumn<AiCall>[] {
  const t = useTranslations("AiCalls");
  const actions = useAiCallActions();

  return [
    {
      id: "startedAt",
      header: t("columns.startedAt"),
      cell: (call) => (
        <span className="whitespace-nowrap">
          {formatJalaliDate(call.startedAt)}{" "}
          <span className="text-muted-foreground">
            {new Date(call.startedAt).toLocaleTimeString("fa-IR")}
          </span>
        </span>
      ),
    },
    {
      id: "reference",
      header: t("columns.reference"),
      cell: (call) => (
        <div className="flex flex-col">
          <span>{t(`referenceTypes.${call.referenceType}`)}</span>
          <span dir="ltr" className="font-mono text-xs text-muted-foreground">
            {call.referenceId.slice(0, 8)}
          </span>
        </div>
      ),
    },
    {
      id: "model",
      header: t("columns.model"),
      cell: (call) => (
        <span dir="ltr" className="font-mono text-xs">
          {call.model ?? call.provider}
        </span>
      ),
    },
    {
      id: "status",
      header: t("columns.status"),
      cell: (call) => (
        <Badge variant={STATUS_VARIANT[call.status]}>{t(`statuses.${call.status}`)}</Badge>
      ),
    },
    {
      id: "duration",
      header: t("columns.duration"),
      cell: (call) => <span className="whitespace-nowrap">{formatDuration(call.durationMs)}</span>,
    },
    {
      id: "tokens",
      header: t("columns.tokens"),
      cell: (call) => formatCount(call.totalTokens),
    },
    {
      id: "cost",
      header: t("columns.cost"),
      cell: (call) => <span dir="ltr">{formatUsd(call.costUsd)}</span>,
    },
    {
      id: "error",
      header: t("columns.error"),
      cell: (call) => (
        <span className="line-clamp-2 max-w-64 text-xs" dir="ltr">
          {call.errorMessage ?? "—"}
        </span>
      ),
    },
    {
      id: "actions",
      header: "",
      cell: (call) => (
        <Button
          variant="ghost"
          size="icon-sm"
          aria-label={t("details.open")}
          onClick={() => actions.showDetails(call)}
        >
          <EyeIcon />
        </Button>
      ),
    },
  ];
}
