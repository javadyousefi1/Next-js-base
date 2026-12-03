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

import { useCatalogTestRun } from "../hooks/use-catalog-test-run";

/** The followed test: status (polled), originals next to the result, and every AI call. */
export function CatalogTestRun() {
  const t = useTranslations("CatalogTest.run");
  const run = useCatalogTestRun();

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
            {run.garment && <span className="text-sm text-muted-foreground">{run.garment}</span>}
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
          <h3 className="text-sm font-semibold">{t("originals")}</h3>
          <div className="grid max-w-xl grid-cols-3 gap-2">
            {run.originals.map((original) => (
              <figure key={original.view} className="flex flex-col gap-1">
                <Image
                  src={original.url}
                  alt={original.label}
                  width={240}
                  height={320}
                  unoptimized
                  className="aspect-3/4 w-full rounded-md border object-cover"
                />
                <figcaption className="text-center text-xs text-muted-foreground">
                  {original.label}
                </figcaption>
              </figure>
            ))}
          </div>
        </div>

        <div className="flex flex-col gap-2">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-semibold">{t("result")}</h3>
            {run.resultUrl && run.panels.length > 0 && (
              <a
                href={run.resultUrl}
                target="_blank"
                rel="noreferrer"
                className="text-sm text-primary underline-offset-4 hover:underline"
              >
                {t("fullSheet")}
              </a>
            )}
          </div>
          {run.panels.length > 0 ? (
            <div className="grid max-w-4xl grid-cols-3 gap-3">
              {run.panels.map((panel) => (
                <figure key={panel.view} className="flex flex-col gap-1">
                  <a href={panel.url} target="_blank" rel="noreferrer">
                    <Image
                      src={panel.url}
                      alt={panel.label}
                      width={512}
                      height={1024}
                      unoptimized
                      className="aspect-1/2 w-full rounded-md border bg-white object-contain"
                    />
                  </a>
                  <figcaption className="text-center text-sm text-muted-foreground">
                    {panel.label}
                  </figcaption>
                </figure>
              ))}
            </div>
          ) : run.resultUrl ? (
            <a href={run.resultUrl} target="_blank" rel="noreferrer">
              <Image
                src={run.resultUrl}
                alt={t("result")}
                width={1536}
                height={1024}
                unoptimized
                className="aspect-3/2 w-full max-w-4xl rounded-md border bg-white object-contain"
              />
            </a>
          ) : (
            <div className="flex aspect-3/2 w-full max-w-4xl items-center justify-center rounded-md border border-dashed text-sm text-muted-foreground">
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
