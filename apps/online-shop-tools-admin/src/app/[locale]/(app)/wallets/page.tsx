import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { WalletLookupForm } from "@/features/wallets/components/wallet-lookup-form";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/wallets">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Wallets", ROUTES.wallets);
}

export default async function WalletsPage() {
  const t = await getTranslations("Wallets");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {/* Reads `?userId=` (useQueryState) → needs a Suspense boundary. */}
      <Suspense>
        <WalletLookupForm />
      </Suspense>
    </>
  );
}
