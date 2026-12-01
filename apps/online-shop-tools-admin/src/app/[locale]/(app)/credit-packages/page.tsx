import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CreditPackageCreateButton } from "@/features/credit-packages/components/credit-package-create-button";
import { CreditPackagesList } from "@/features/credit-packages/components/credit-packages-list";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/credit-packages">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "CreditPackages", ROUTES.creditPackages);
}

export default async function CreditPackagesPage() {
  const t = await getTranslations("CreditPackages");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<CreditPackageCreateButton />}
      />
      <Suspense>
        <CreditPackagesList />
      </Suspense>
    </>
  );
}
