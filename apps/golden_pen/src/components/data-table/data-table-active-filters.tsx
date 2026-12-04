"use client";

import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { DataTableVariant } from "./data-table-layout";
import { useActiveFilters } from "./use-active-filters";

/** One removable badge per active filter value (and the search); "clear all" from two badges on. */
export function DataTableActiveFilters({ variant = "default" }: { variant?: DataTableVariant }) {
  const t = useTranslations("DataTable");
  const { badges, clearAll } = useActiveFilters();

  // The default row always takes its height and never wraps (it scrolls sideways): adding the
  // first badge does not push the table down. The roomy one is there only when a badge is.
  if (variant === "roomy" && badges.length === 0) return null;

  return (
    <div className="flex h-7 items-center gap-2 overflow-x-auto">
      {badges.map((badge) => (
        <Badge key={badge.key} variant="secondary" className="gap-1">
          {badge.label}
          <button
            type="button"
            aria-label={badge.removeLabel}
            className="rounded-full hover:text-foreground"
            onClick={badge.remove}
          >
            <XIcon className="size-3" />
          </button>
        </Badge>
      ))}
      {badges.length >= 2 ? (
        <Button variant="link" size="sm" onClick={clearAll}>
          {t("clearAll")}
        </Button>
      ) : null}
    </div>
  );
}
