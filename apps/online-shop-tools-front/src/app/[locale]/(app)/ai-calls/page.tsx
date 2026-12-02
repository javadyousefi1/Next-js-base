import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { AI_CALLS_COLUMN_KEYS } from "@/features/ai-calls/ai-calls-column-keys";
import { AiCallsTable } from "@/features/ai-calls/components/ai-calls-table";
import { AiCallsToolbar } from "@/features/ai-calls/components/ai-calls-toolbar";
import { AiUsageSummary } from "@/features/ai-calls/components/ai-usage-summary";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/ai-calls">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "AiCalls", ROUTES.aiCalls);
}

export default async function AiCallsPage() {
  const t = await getTranslations("AiCalls");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <AiCallsToolbar />
        </Suspense>
        {/* Reads the same URL filters as the table (nuqs) → its own Suspense boundary. */}
        <Suspense>
          <AiUsageSummary />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={AI_CALLS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <AiCallsTable />
        </Suspense>
      </div>
    </>
  );
}
