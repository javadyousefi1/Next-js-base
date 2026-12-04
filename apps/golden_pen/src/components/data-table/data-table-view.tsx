"use client";

import { DataTableProvider } from "@repo/table/data-table-context";
import type { DataTableColumn, DataTableFilter, TableController } from "@repo/table/types";
import { cn } from "@repo/ui/lib/utils";
import type { ReactNode } from "react";

import { DataTable } from "./data-table";
import type { DataTableEmptyTexts } from "./data-table-empty";
import type { DataTableVariant } from "./data-table-layout";
import { DataTablePagination } from "./data-table-pagination";

type DataTableViewProps<TRow extends { id: string | number }> = DataTableEmptyTexts & {
  table: TableController<TRow>;
  columns: DataTableColumn<TRow>[];
  filters?: DataTableFilter[];
  searchPlaceholder: string;
  variant?: DataTableVariant;
  /** Replaces the pagination bar under the table (it reads the table context). */
  footer?: ReactNode;
  /** Text on the start side of the pagination bar, e.g. «نمایش ۱ تا ۶ از ۶ موکل». */
  totalText?: (range: { from: number; to: number; total: number }) => string;
  /** Rendered inside the table context (e.g. a review sheet that reads the table). */
  children?: ReactNode;
};

/**
 * A server-driven table: rows + pagination in one table context. The toolbar is NOT part of it:
 * the page renders it in its own Suspense (`DataTableToolbarHost`), so it never appears late.
 *
 *   <DataTableView table={useUsersTable()} columns={useUsersColumns()} filters={useUsersFilters()} />
 */
export function DataTableView<TRow extends { id: string | number }>({
  children,
  variant = "default",
  footer,
  totalText,
  emptyTitle,
  emptyDescription,
  emptyAction,
  ...context
}: DataTableViewProps<TRow>) {
  return (
    <DataTableProvider {...context}>
      <div className={cn("flex flex-col", variant === "roomy" ? "gap-3" : "gap-4")}>
        <DataTable
          variant={variant}
          emptyTitle={emptyTitle}
          emptyDescription={emptyDescription}
          emptyAction={emptyAction}
        />
        {footer ?? <DataTablePagination variant={variant} totalText={totalText} />}
      </div>
      {children}
    </DataTableProvider>
  );
}
