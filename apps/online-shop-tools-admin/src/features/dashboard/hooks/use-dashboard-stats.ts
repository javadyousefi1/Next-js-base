"use client";

import { useCatalogItemsListQuery } from "@/features/catalog-items/catalog-items.api";
import { useCreditPackagesQuery } from "@/features/credit-packages/credit-packages.api";
import { useGenerationsListQuery } from "@/features/generations/generations.api";
import { useUserStatsQuery } from "@/features/users/users.api";

const ONE_ROW = { page: 1, pageSize: 1 } as const;

/** Counts for the dashboard's stat cards. Each query only asks for the total (`pageSize: 1`). */
export function useDashboardStats() {
  const users = useUserStatsQuery();
  const catalogItems = useCatalogItemsListQuery({ ...ONE_ROW, status: null, ownerId: null });
  const generations = useGenerationsListQuery({ ...ONE_ROW, status: null, ownerId: null });
  const packages = useCreditPackagesQuery();

  return {
    isLoading:
      users.isPending || catalogItems.isPending || generations.isPending || packages.isPending,
    users: users.data,
    catalogItemsTotal: catalogItems.data?.total ?? 0,
    generationsTotal: generations.data?.total ?? 0,
    activePackages: packages.data?.filter((pack) => pack.active).length ?? 0,
  };
}
