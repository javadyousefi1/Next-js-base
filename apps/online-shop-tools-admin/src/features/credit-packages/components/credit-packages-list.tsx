"use client";

import { Badge } from "@repo/ui/components/badge";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Switch } from "@repo/ui/components/switch";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@repo/ui/components/table";
import { useTranslations } from "next-intl";

import { QueryError } from "@/components/feedback/query-error";
import { formatJalaliDate } from "@/lib/format-date";

import { useCreditPackageActions } from "../hooks/use-credit-package-actions";
import { useCreditPackagesList } from "../hooks/use-credit-packages-list";

export function CreditPackagesList() {
  const t = useTranslations("CreditPackages");
  const { packages, isLoading, isError, retry } = useCreditPackagesList();
  const actions = useCreditPackageActions();

  if (isError) return <QueryError onRetry={retry} />;

  return (
    <Table>
      <TableHeader>
        <TableRow>
          <TableHead>{t("columns.name")}</TableHead>
          <TableHead>{t("columns.credits")}</TableHead>
          <TableHead>{t("columns.priceToman")}</TableHead>
          <TableHead>{t("columns.active")}</TableHead>
          <TableHead>{t("columns.createdAt")}</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {isLoading ? (
          <TableRow>
            <TableCell colSpan={5}>
              <Skeleton className="h-24 w-full" />
            </TableCell>
          </TableRow>
        ) : (
          packages.map((pack) => (
            <TableRow key={pack.id}>
              <TableCell className="font-medium">{pack.name}</TableCell>
              <TableCell dir="ltr">{pack.credits.toLocaleString("fa-IR")}</TableCell>
              <TableCell dir="ltr">{pack.priceToman.toLocaleString("fa-IR")}</TableCell>
              <TableCell>
                <div className="flex items-center gap-2">
                  <Switch
                    checked={pack.active}
                    disabled={actions.isToggling(pack)}
                    onCheckedChange={() => actions.toggleActive(pack)}
                    aria-label={t("columns.active")}
                  />
                  <Badge variant={pack.active ? "default" : "outline"}>
                    {pack.active ? t("active") : t("inactive")}
                  </Badge>
                </div>
              </TableCell>
              <TableCell>{formatJalaliDate(pack.createdAt)}</TableCell>
            </TableRow>
          ))
        )}
      </TableBody>
    </Table>
  );
}
