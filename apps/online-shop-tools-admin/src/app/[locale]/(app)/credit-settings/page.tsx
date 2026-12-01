import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CreditSettingsForm } from "@/features/credit-settings/components/credit-settings-form";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/credit-settings">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "CreditSettings", ROUTES.creditSettings);
}

export default async function CreditSettingsPage() {
  const t = await getTranslations("CreditSettings");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <Suspense>
        <CreditSettingsForm />
      </Suspense>
    </>
  );
}
