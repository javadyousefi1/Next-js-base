"use client";

import { PackageIcon, ShirtIcon, SparklesIcon, UsersIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { ROUTES } from "@/config/routes";

import { useDashboardStats } from "../hooks/use-dashboard-stats";
import { StatCard } from "./stat-card";

export function DashboardContent() {
  const t = useTranslations("Dashboard");
  const stats = useDashboardStats();

  return (
    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <StatCard
        icon={UsersIcon}
        label={t("stats.users")}
        value={stats.users?.total}
        href={ROUTES.users}
      />
      <StatCard
        icon={ShirtIcon}
        label={t("stats.catalogItems")}
        value={stats.catalogItemsTotal}
        href={ROUTES.catalogItems}
      />
      <StatCard
        icon={SparklesIcon}
        label={t("stats.generations")}
        value={stats.generationsTotal}
        href={ROUTES.generations}
      />
      <StatCard
        icon={PackageIcon}
        label={t("stats.activePackages")}
        value={stats.activePackages}
        href={ROUTES.creditPackages}
      />
    </div>
  );
}
