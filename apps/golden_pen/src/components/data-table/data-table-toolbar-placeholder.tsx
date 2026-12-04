import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";

import type { DataTableVariant } from "./data-table-layout";

/**
 * Static stand-in for `<DataTableToolbar>` (server-safe) until the client toolbar, which reads
 * the URL, can render a few ms after the page shell. Same sizes: search/Filters row + badges row.
 */
export function DataTableToolbarPlaceholder({
  search = true,
  variant = "default",
}: {
  search?: boolean;
  variant?: DataTableVariant;
}) {
  const roomy = variant === "roomy";

  return (
    <div className="flex flex-col gap-3" aria-hidden>
      <div className="flex items-center gap-2">
        {search ? (
          <Skeleton
            className={cn("w-full", roomy ? "h-9 flex-1 basis-70 sm:max-w-130" : "h-8 sm:max-w-xs")}
          />
        ) : null}
        <Skeleton className={cn("ms-auto w-24", roomy ? "h-9" : "h-8")} />
      </div>
      {roomy ? null : <div className="h-7" />}
    </div>
  );
}
