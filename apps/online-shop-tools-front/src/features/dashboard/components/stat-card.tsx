"use client";

import { Card, CardContent } from "@repo/ui/components/card";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import type { LucideIcon } from "lucide-react";

import type { AppRoute } from "@/config/routes";
import { Link } from "@/i18n/navigation";

type StatCardProps = {
  icon: LucideIcon;
  label: string;
  value: number | undefined;
  href: AppRoute;
};

/** One dashboard count: a skeleton while loading, a link to its page. */
export function StatCard({ icon: Icon, label, value, href }: StatCardProps) {
  return (
    <Link
      href={href}
      className="rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      <Card className="h-full transition-shadow hover:shadow-md">
        <CardContent className="flex items-center gap-4">
          <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
            <Icon className="size-5" aria-hidden />
          </span>
          <div className="flex flex-col gap-1">
            <span className="text-sm text-muted-foreground">{label}</span>
            {value === undefined ? (
              <Skeleton className="h-8 w-16" />
            ) : (
              <span dir="ltr" className={cn("font-heading text-2xl font-semibold tabular-nums")}>
                {value.toLocaleString("fa-IR")}
              </span>
            )}
          </div>
        </CardContent>
      </Card>
    </Link>
  );
}
