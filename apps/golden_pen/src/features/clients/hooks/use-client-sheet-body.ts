"use client";

import { useClientDetailQuery } from "../clients.api";

/** The sheet's data: the client's detail (identity included) for the open id. */
export function useClientSheetBody(clientId: string | null) {
  const query = useClientDetailQuery(clientId);

  return {
    client: query.data ?? null,
    isLoading: query.isPending && clientId !== null,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
