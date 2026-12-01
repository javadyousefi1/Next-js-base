import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { PaymentsTable } from "@/features/payments/components/payments-table";
import { PaymentsToolbar } from "@/features/payments/components/payments-toolbar";
import { PAYMENTS_COLUMN_KEYS } from "@/features/payments/payments-column-keys";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/payments">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Payments", ROUTES.payments);
}

export default async function PaymentsPage() {
  const t = await getTranslations("Payments");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <PaymentsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={PAYMENTS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <PaymentsTable />
        </Suspense>
      </div>
    </>
  );
}
