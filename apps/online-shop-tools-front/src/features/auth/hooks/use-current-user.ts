"use client";

import { useSessionQuery } from "../auth.api";

/** The signed-in admin (`undefined` while loading). */
export function useCurrentUser() {
  const query = useSessionQuery();
  const user = query.data;

  return { user, isLoading: query.isPending, isError: query.isError };
}
