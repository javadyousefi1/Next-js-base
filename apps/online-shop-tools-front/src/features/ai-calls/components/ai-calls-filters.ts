"use client";

import type { DataTableFilter } from "@repo/table/types";
import { useTranslations } from "next-intl";

import { AI_CALL_STATUSES, AI_PROVIDERS, AI_REFERENCE_TYPES } from "../schemas/ai-call.schema";

export function useAiCallsFilters(): DataTableFilter[] {
  const t = useTranslations("AiCalls");

  return [
    {
      type: "select",
      id: "status",
      title: t("filters.status"),
      options: AI_CALL_STATUSES.map((status) => ({
        value: status,
        label: t(`statuses.${status}`),
      })),
    },
    {
      type: "select",
      id: "referenceType",
      title: t("filters.referenceType"),
      options: AI_REFERENCE_TYPES.map((type) => ({
        value: type,
        label: t(`referenceTypes.${type}`),
      })),
    },
    {
      type: "select",
      id: "provider",
      title: t("filters.provider"),
      options: AI_PROVIDERS.map((provider) => ({
        value: provider,
        label: t(`providers.${provider}`),
      })),
    },
    { type: "text", id: "referenceId", title: t("filters.referenceId"), placeholder: "UUID" },
  ];
}
