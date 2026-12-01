import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { WalletTransactionsTable } from "@/features/wallet-transactions/components/wallet-transactions-table";
import { WalletTransactionsToolbar } from "@/features/wallet-transactions/components/wallet-transactions-toolbar";
import { WALLET_TRANSACTIONS_COLUMN_KEYS } from "@/features/wallet-transactions/wallet-transactions-column-keys";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/wallet-transactions">): Promise<Metadata> {
  return pageMetadata(
    await getLocaleParam(params),
    "WalletTransactions",
    ROUTES.walletTransactions,
  );
}

export default async function WalletTransactionsPage() {
  const t = await getTranslations("WalletTransactions");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <WalletTransactionsToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              headers={WALLET_TRANSACTIONS_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <WalletTransactionsTable />
        </Suspense>
      </div>
    </>
  );
}
