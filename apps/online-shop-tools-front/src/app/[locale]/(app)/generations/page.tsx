import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { GenerationsTable } from "@/features/generations/components/generations-table";
import { GenerationsToolbar } from "@/features/generations/components/generations-toolbar";
import { GENERATIONS_COLUMN_KEYS } from "@/features/generations/generations-column-keys";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/generations">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Generations", ROUTES.generations);
}

export default async function GenerationsPage() {
  const t = await getTranslations("Generations");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <GenerationsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={GENERATIONS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <GenerationsTable />
        </Suspense>
      </div>
    </>
  );
}
