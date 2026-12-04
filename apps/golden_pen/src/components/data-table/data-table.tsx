"use client";

import { useDataTable } from "@repo/table/data-table-context";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { cn } from "@repo/ui/lib/utils";

import { DataTableColumnHeader } from "./data-table-column-header";
import { DataTableEmpty, type DataTableEmptyTexts } from "./data-table-empty";
import { DataTableError } from "./data-table-error";
import { STATE_HEIGHT_CLASS, TABLE_LAYOUT, type DataTableVariant } from "./data-table-layout";
import { DataTableSkeleton } from "./data-table-skeleton";

type DataTableProps = DataTableEmptyTexts & { variant?: DataTableVariant };

/**
 * Rows of a server-driven table, with its loading / error / empty states and sortable headers.
 * Loaded rows take exactly their own height; loading shows skeleton rows of the same row height,
 * empty / error a fixed-height block (see `data-table-layout.ts`).
 */
export function DataTable({ variant = "default", ...emptyTexts }: DataTableProps) {
  const { table, columns } = useDataTable();
  const layout = TABLE_LAYOUT[variant];
  const rows = table.state.pageSize;

  return (
    <div className={cn("overflow-hidden border", layout.frame)}>
      <Table>
        <TableHeader>
          <TableRow className={layout.headerRow}>
            {columns.map((column) => (
              <TableHead key={column.id} className={layout.head}>
                {column.sortable ? (
                  <DataTableColumnHeader
                    title={column.header}
                    direction={table.state.sortBy === column.id ? table.state.order : null}
                    onSort={() => table.toggleSort(column.id)}
                  />
                ) : (
                  column.header
                )}
              </TableHead>
            ))}
          </TableRow>
        </TableHeader>
        {table.isLoading ? (
          <DataTableSkeleton columns={columns.length} rows={rows} variant={variant} />
        ) : (
          <TableBody
            aria-busy={table.isFetching}
            className={cn("transition-opacity", table.isFetching && "opacity-60")}
          >
            {table.isError || table.rows.length === 0 ? (
              <TableRow>
                <TableCell colSpan={columns.length} className="p-0">
                  <div className={STATE_HEIGHT_CLASS}>
                    {table.isError ? (
                      <DataTableError onRetry={table.retry} />
                    ) : (
                      <DataTableEmpty
                        hasFilters={table.hasFilters}
                        onReset={table.resetFilters}
                        {...emptyTexts}
                      />
                    )}
                  </div>
                </TableCell>
              </TableRow>
            ) : (
              table.rows.map((row) => (
                <TableRow key={row.id} className={layout.bodyRow}>
                  {columns.map((column) => (
                    <TableCell key={column.id} className={layout.cell}>
                      {column.cell(row)}
                    </TableCell>
                  ))}
                </TableRow>
              ))
            )}
          </TableBody>
        )}
      </Table>
    </div>
  );
}
