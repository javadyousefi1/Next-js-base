import { PAGE_SIZES } from "@repo/table/search-params";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Table, TableHead, TableHeader, TableRow } from "@repo/ui/components/table";
import { cn } from "@repo/ui/lib/utils";

import { TABLE_LAYOUT, type DataTableVariant } from "./data-table-layout";
import { DataTableSkeleton } from "./data-table-skeleton";

type DataTablePlaceholderProps = {
  /** Column titles (translated by the page), in the table's column order. */
  headers: readonly string[];
  variant?: DataTableVariant;
};

/**
 * Static stand-in (server-safe) for the table and its pagination bar while the server fetches:
 * the real header row + skeleton rows, the same footprint as `<DataTable>` +
 * `<DataTablePagination>` for the default page size.
 */
export function DataTablePlaceholder({ headers, variant = "default" }: DataTablePlaceholderProps) {
  const rows = PAGE_SIZES[0];
  const layout = TABLE_LAYOUT[variant];

  return (
    <div className="flex flex-col gap-4" aria-busy>
      <div className={cn("overflow-hidden border", layout.frame)}>
        <Table>
          <TableHeader>
            <TableRow className={layout.headerRow}>
              {headers.map((header) => (
                <TableHead key={header} className={layout.head}>
                  {header}
                </TableHead>
              ))}
            </TableRow>
          </TableHeader>
          <DataTableSkeleton columns={headers.length} rows={rows} variant={variant} />
        </Table>
      </div>
      <div className="flex min-h-8 items-center justify-between gap-3" aria-hidden>
        <Skeleton className="h-5 w-24" />
        <Skeleton className="h-8 w-72 max-w-full" />
      </div>
    </div>
  );
}
