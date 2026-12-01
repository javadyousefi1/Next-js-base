import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CATALOG_ITEMS_COLUMN_KEYS } from "@/features/catalog-items/catalog-items-column-keys";
import { CatalogItemsTable } from "@/features/catalog-items/components/catalog-items-table";
import { CatalogItemsToolbar } from "@/features/catalog-items/components/catalog-items-toolbar";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/catalog-items">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "CatalogItems", ROUTES.catalogItems);
}

export default async function CatalogItemsPage() {
  const t = await getTranslations("CatalogItems");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <CatalogItemsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={CATALOG_ITEMS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <CatalogItemsTable />
        </Suspense>
      </div>
    </>
  );
}
