import { Skeleton } from "@repo/ui/components/skeleton";
import { TableBody, TableCell, TableRow } from "@repo/ui/components/table";

import { TABLE_LAYOUT, type DataTableVariant } from "./data-table-layout";

type DataTableSkeletonProps = {
  columns: number;
  rows: number;
  variant?: DataTableVariant;
};

/** Loading rows with the same row height as the real ones (inside the table's `<Table>`). */
export function DataTableSkeleton({ columns, rows, variant = "default" }: DataTableSkeletonProps) {
  const layout = TABLE_LAYOUT[variant];

  return (
    <TableBody aria-hidden>
      {Array.from({ length: rows }, (_row, row) => (
        <TableRow key={row} className={layout.bodyRow}>
          {Array.from({ length: columns }, (_column, column) => (
            <TableCell key={column} className={layout.cell}>
              <Skeleton className="h-5 w-full" />
            </TableCell>
          ))}
        </TableRow>
      ))}
    </TableBody>
  );
}
