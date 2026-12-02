"use client";

import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import {
  formatBytes,
  formatCount,
  formatDuration,
  formatJson,
  formatUsd,
  promptOf,
} from "../ai-call-format";
import type { AiCall } from "../schemas/ai-call.schema";

type Row = { label: string; value: string; ltr?: boolean };

/** The details dialog of one call, as labelled sections of text and JSON blocks. */
export function useAiCallDetails(call: AiCall) {
  const t = useTranslations("AiCalls.details");
  const tStatus = useTranslations("AiCalls.statuses");

  const sections: { title: string; rows: Row[] }[] = [
    {
      title: t("general"),
      rows: [
        { label: t("status"), value: tStatus(call.status) },
        { label: t("reference"), value: `${call.referenceType} · ${call.referenceId}`, ltr: true },
        { label: t("attempt"), value: `${call.attempt} / ${call.deferral}`, ltr: true },
        { label: t("provider"), value: `${call.provider} · ${call.operation}`, ltr: true },
        { label: t("model"), value: call.model ?? "—", ltr: true },
        { label: t("promptVersion"), value: call.promptVersion ?? "—", ltr: true },
        { label: t("requestId"), value: call.requestId ?? "—", ltr: true },
        { label: t("httpStatus"), value: call.httpStatus?.toString() ?? "—", ltr: true },
      ],
    },
    {
      title: t("timing"),
      rows: [
        { label: t("startedAt"), value: formatJalaliDate(call.startedAt) },
        { label: t("startedTime"), value: new Date(call.startedAt).toLocaleTimeString("fa-IR") },
        { label: t("limiterWait"), value: formatDuration(call.limiterWaitMs) },
        { label: t("duration"), value: formatDuration(call.durationMs) },
        { label: t("providerProcessing"), value: formatDuration(call.providerProcessingMs) },
      ],
    },
    {
      title: t("usage"),
      rows: [
        { label: t("inputImages"), value: formatCount(call.inputImages) },
        { label: t("inputBytes"), value: formatBytes(call.inputBytes), ltr: true },
        { label: t("outputBytes"), value: formatBytes(call.outputBytes), ltr: true },
        { label: t("inputTextTokens"), value: formatCount(call.inputTextTokens) },
        { label: t("inputImageTokens"), value: formatCount(call.inputImageTokens) },
        { label: t("inputCachedTokens"), value: formatCount(call.inputCachedTokens) },
        { label: t("outputImageTokens"), value: formatCount(call.outputImageTokens) },
        { label: t("outputTextTokens"), value: formatCount(call.outputTextTokens) },
        { label: t("totalTokens"), value: formatCount(call.totalTokens) },
        { label: t("cost"), value: formatUsd(call.costUsd), ltr: true },
      ],
    },
  ];

  if (call.errorMessage) {
    sections.push({
      title: t("error"),
      rows: [
        { label: t("errorType"), value: call.errorType ?? "—", ltr: true },
        { label: t("errorCode"), value: call.errorCode ?? "—", ltr: true },
        { label: t("errorMessage"), value: call.errorMessage, ltr: true },
      ],
    });
  }

  const blocks = [
    { title: t("prompt"), text: promptOf(call.request) ?? "—" },
    { title: t("price"), text: formatJson(call.price) },
    { title: t("request"), text: formatJson(call.request) },
    { title: t("response"), text: formatJson(call.response) },
    { title: t("headers"), text: formatJson(call.responseHeaders) },
  ];

  return { sections, blocks };
}
