"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { AiCallDetails } from "../components/ai-call-details";
import type { AiCall } from "../schemas/ai-call.schema";

/** Row action of the AI calls table: every recorded field of one call, in a wide dialog. */
export function useAiCallActions() {
  const t = useTranslations("AiCalls");

  const showDetails = (call: AiCall) =>
    void modal.open(<AiCallDetails call={call} />, { title: t("details.title"), size: "xl" });

  return { showDetails };
}
