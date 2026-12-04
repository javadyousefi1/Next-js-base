"use client";

import { Skeleton } from "@repo/ui/components/skeleton";

import { QueryError } from "@/components/feedback/query-error";

import type { useClientActions } from "../hooks/use-client-actions";
import { useClientSheetBody } from "../hooks/use-client-sheet-body";
import { ClientEditForm } from "./client-edit-form";

type ClientSheetBodyProps = {
  clientId: string | null;
  actions: ReturnType<typeof useClientActions>;
  onClose: () => void;
};

/** The sheet's content: a skeleton while the detail loads, then the edit form. */
export function ClientSheetBody({ clientId, actions, onClose }: ClientSheetBodyProps) {
  const body = useClientSheetBody(clientId);

  if (body.isLoading) {
    return (
      <div className="flex flex-col gap-3 px-6 py-5" aria-busy>
        <Skeleton className="h-14 w-full" />
        <Skeleton className="h-64 w-full" />
      </div>
    );
  }
  if (body.isError) {
    return (
      <div className="px-6 py-5">
        <QueryError onRetry={body.retry} />
      </div>
    );
  }
  if (!body.client) return null;

  return (
    <ClientEditForm key={body.client.id} client={body.client} actions={actions} onClose={onClose} />
  );
}
