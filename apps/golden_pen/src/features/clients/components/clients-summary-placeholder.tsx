import { Skeleton } from "@repo/ui/components/skeleton";

import { SUMMARY_CARD, SUMMARY_GRID } from "./clients-summary-layout";

/** Static stand-in for `<ClientsSummary>` (same grid and card size) until the client component can read the URL. */
export function ClientsSummaryPlaceholder() {
  return (
    <div className={SUMMARY_GRID} aria-hidden>
      {Array.from({ length: 4 }, (_, index) => (
        <div key={index} className={SUMMARY_CARD}>
          <Skeleton className="h-5 w-24" />
          <Skeleton className="h-7 w-14" />
          <Skeleton className="h-4 w-32" />
        </div>
      ))}
    </div>
  );
}
