import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { BACKGROUNDS_COLUMN_KEYS } from "@/features/backgrounds/backgrounds-column-keys";
import { BackgroundCreateButton } from "@/features/backgrounds/components/background-create-button";
import { BackgroundsTable } from "@/features/backgrounds/components/backgrounds-table";
import { BackgroundsToolbar } from "@/features/backgrounds/components/backgrounds-toolbar";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/backgrounds">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Backgrounds", ROUTES.backgrounds);
}

export default async function BackgroundsPage() {
  const t = await getTranslations("Backgrounds");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<BackgroundCreateButton />}
      />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <BackgroundsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={BACKGROUNDS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <BackgroundsTable />
        </Suspense>
      </div>
    </>
  );
}
