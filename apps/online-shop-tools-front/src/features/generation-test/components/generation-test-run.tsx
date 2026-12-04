"use client";

import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Spinner } from "@repo/ui/components/spinner";
import { cn } from "@repo/ui/lib/utils";
import { DownloadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { Link } from "@/i18n/navigation";

import { useGenerationTestRun } from "../hooks/use-generation-test-run";

/** The followed test: status (polled), the picture, and every AI call. */
export function GenerationTestRun() {
  const t = useTranslations("GenerationTest.run");
  const run = useGenerationTestRun();

  if (!run.id) return null;
  if (run.isLoading) return <Skeleton className="h-96 rounded-xl" />;
  if (run.loadError) {
    return (
      <p role="alert" className="text-sm text-destructive">
        {run.loadError}
      </p>
    );
  }

  return (
    <Card>
      <CardContent className="flex flex-col gap-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2 className="font-semibold">{t("title")}</h2>
            {run.strategy && <span className="text-sm text-muted-foreground">{run.strategy}</span>}
            {run.status && (
              <Badge variant={run.statusVariant}>
                {run.pending && <Spinner data-icon="inline-start" />}
                {run.status}
              </Badge>
            )}
          </div>
          <div className="flex gap-2">
            {run.archiveHref && (
              <Button
                variant="outline"
                size="sm"
                render={<a href={run.archiveHref} download aria-label={t("download")} />}
              >
                <DownloadIcon data-icon="inline-start" />
                {t("download")}
              </Button>
            )}
            <Button variant="outline" size="sm" render={<Link href={run.allCallsHref} />}>
              {t("allCalls")}
            </Button>
            <Button variant="ghost" size="sm" onClick={run.reset}>
              {t("newTest")}
            </Button>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {run.stats.map((stat) => (
            <div key={stat.label} className="rounded-lg border p-3">
              <dt className="text-xs text-muted-foreground">{stat.label}</dt>
              <dd dir="ltr" className="text-end text-lg font-semibold tabular-nums">
                {stat.value}
              </dd>
            </div>
          ))}
        </dl>

        {run.failureReason && (
          <p
            role="alert"
            dir="ltr"
            className="rounded-md bg-destructive/10 p-3 text-sm text-destructive"
          >
            {run.failureReason}
          </p>
        )}

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t("result")}</h3>
          {run.resultUrl ? (
            <a href={run.resultUrl} target="_blank" rel="noreferrer" className="w-full max-w-md">
              <Image
                src={run.resultUrl}
                alt={t("result")}
                width={1024}
                height={1536}
                unoptimized
                className="aspect-2/3 w-full rounded-md border object-contain"
              />
            </a>
          ) : (
            <div className="flex aspect-2/3 w-full max-w-md items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
              {run.pending ? t("waiting") : t("noResult")}
            </div>
          )}
        </div>

        <div className="flex flex-col gap-2">
          <h3 className="text-sm font-semibold">{t("calls")}</h3>
          {run.calls.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("noCalls")}</p>
          )}
          {run.calls.map((call) => (
            <div
              key={call.id}
              className="grid grid-cols-2 gap-2 rounded-md border p-2 text-sm md:grid-cols-5"
            >
              <span dir="ltr" className="text-start font-mono text-xs">
                {call.model}
              </span>
              <span className={cn(!call.succeeded && "text-destructive")}>{call.status}</span>
              <span>{call.duration}</span>
              <span>{t("tokens", { tokens: call.tokens })}</span>
              <span dir="ltr" className="text-end">
                {call.cost}
              </span>
              {call.error && (
                <span dir="ltr" className="col-span-full text-xs text-destructive">
                  {call.error}
                </span>
              )}
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  );
}
