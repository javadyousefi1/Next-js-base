import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CatalogTestForm } from "@/features/catalog-test/components/catalog-test-form";
import { CatalogTestRun } from "@/features/catalog-test/components/catalog-test-run";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/catalog-test">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "CatalogTest", ROUTES.catalogTest);
}

export default async function CatalogTestPage() {
  const t = await getTranslations("CatalogTest");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {/* Both read `?item=` (useQueryStates) → need a Suspense boundary. */}
      <div className="flex flex-col gap-4">
        <Suspense>
          <CatalogTestForm />
        </Suspense>
        <Suspense>
          <CatalogTestRun />
        </Suspense>
      </div>
    </>
  );
}
