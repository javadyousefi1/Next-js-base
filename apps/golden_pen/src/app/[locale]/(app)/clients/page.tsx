import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CLIENTS_COLUMN_KEYS } from "@/features/clients/clients-column-keys";
import { ClientCreateButton } from "@/features/clients/components/client-create-button";
import { ClientsSummary } from "@/features/clients/components/clients-summary";
import { ClientsSummaryPlaceholder } from "@/features/clients/components/clients-summary-placeholder";
import { ClientsTable } from "@/features/clients/components/clients-table";
import { ClientsToolbar } from "@/features/clients/components/clients-toolbar";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/clients">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Clients", ROUTES.clients);
}

export default async function ClientsPage() {
  const t = await getTranslations("Clients");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<ClientCreateButton />}
      />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<ClientsSummaryPlaceholder />}>
          <ClientsSummary />
        </Suspense>
        <Suspense fallback={<DataTableToolbarPlaceholder />}>
          <ClientsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder headers={CLIENTS_COLUMN_KEYS.map((key) => t(`columns.${key}`))} />
          }
        >
          <ClientsTable />
        </Suspense>
      </div>
    </>
  );
}
