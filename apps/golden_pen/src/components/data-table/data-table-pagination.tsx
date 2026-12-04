"use client";

import { useDataTable } from "@repo/table/data-table-context";
import { PAGE_SIZES } from "@repo/table/search-params";
import { Button } from "@repo/ui/components/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import {
  ChevronLeftIcon,
  ChevronRightIcon,
  ChevronsLeftIcon,
  ChevronsRightIcon,
} from "lucide-react";
import { useTranslations } from "next-intl";

import type { DataTableVariant } from "./data-table-layout";

type DataTablePaginationProps = {
  variant?: DataTableVariant;
  /** The text on the start side, e.g. «نمایش ۱ تا ۶ از ۶ موکل»; default: the total («۲۷ نتیجه»). */
  totalText?: (range: { from: number; to: number; total: number }) => string;
};

const numberFormat = new Intl.NumberFormat("fa-IR");
const PAGE_SIZE_ITEMS = PAGE_SIZES.map((size) => ({
  value: size,
  label: numberFormat.format(size),
}));

/** Total, rows per page and page buttons of the table. */
export function DataTablePagination({ variant = "default", totalText }: DataTablePaginationProps) {
  const t = useTranslations("DataTable");
  const { table } = useDataTable();
  const { page, pageSize } = table.state;
  const pageCount = Math.max(1, Math.ceil(table.total / pageSize));
  const roomy = variant === "roomy";
  const buttonSize = roomy ? "icon" : "icon-sm";
  const range = {
    from: table.total === 0 ? 0 : (page - 1) * pageSize + 1,
    to: Math.min(page * pageSize, table.total),
    total: table.total,
  };

  // Same height as the real bar (`min-h-8`): it never appears late.
  if (table.isLoading) {
    return (
      <div className="flex min-h-8 items-center justify-between gap-3" aria-hidden>
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-72 max-w-full" />
      </div>
    );
  }

  return (
    <div
      className={cn(
        "flex min-h-8 flex-wrap items-center justify-between gap-3 text-sm",
        roomy && "text-[13px]",
      )}
    >
      <p className="text-muted-foreground">
        {totalText ? totalText(range) : t("total", { total: table.total })}
      </p>

      <div className="flex flex-wrap items-center gap-4">
        <div className="flex items-center gap-2">
          <span className="text-muted-foreground">{t("rowsPerPage")}</span>
          <Select
            value={pageSize}
            items={PAGE_SIZE_ITEMS}
            onValueChange={(size) => table.setPageSize(Number(size))}
          >
            <SelectTrigger
              size="sm"
              className={cn(roomy && "h-8 w-18")}
              aria-label={t("rowsPerPage")}
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {PAGE_SIZE_ITEMS.map((item) => (
                <SelectItem key={item.value} value={item.value}>
                  {item.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span className={cn("tabular-nums", roomy && "font-medium")}>
          {t("summary", { page, pageCount })}
        </span>

        <div className="flex items-center gap-1">
          <Button
            variant="outline"
            size={buttonSize}
            aria-label={t("first")}
            disabled={page <= 1}
            onClick={() => table.setPage(1)}
          >
            <ChevronsLeftIcon className="rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            size={buttonSize}
            aria-label={t("previous")}
            disabled={page <= 1}
            onClick={() => table.setPage(page - 1)}
          >
            <ChevronLeftIcon className="rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            size={buttonSize}
            aria-label={t("next")}
            disabled={page >= pageCount}
            onClick={() => table.setPage(page + 1)}
          >
            <ChevronRightIcon className="rtl:rotate-180" />
          </Button>
          <Button
            variant="outline"
            size={buttonSize}
            aria-label={t("last")}
            disabled={page >= pageCount}
            onClick={() => table.setPage(pageCount)}
          >
            <ChevronsRightIcon className="rtl:rotate-180" />
          </Button>
        </div>
      </div>
    </div>
  );
}
