"use client";

import { Skeleton } from "@repo/ui/components/skeleton";

import { DataTablePagination } from "@/components/data-table/data-table-pagination";

import { useClientInvitesFooter } from "../hooks/use-client-invites-footer";

/** «۴ لینک · ۲ فعال» under the table; the page buttons join it only when the list has more than one page. */
export function ClientInvitesFooter() {
  const footer = useClientInvitesFooter();

  if (footer.isLoading) return <Skeleton className="h-5 w-24" aria-hidden />;
  if (footer.hasPages) {
    return <DataTablePagination variant="roomy" totalText={() => footer.text} />;
  }

  return (
    <p className="flex min-h-8 items-center text-[13px] text-muted-foreground">{footer.text}</p>
  );
}
