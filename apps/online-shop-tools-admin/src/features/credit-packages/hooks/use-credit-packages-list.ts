"use client";

import { useCreditPackagesQuery } from "../credit-packages.api";

/** The plain (non-paginated) list of credit packages. */
export function useCreditPackagesList() {
  const query = useCreditPackagesQuery();

  return {
    packages: query.data ?? [],
    isLoading: query.isPending,
    isError: query.isError,
    retry: () => void query.refetch(),
  };
}
