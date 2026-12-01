import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { ModelCreateButton } from "@/features/models/components/model-create-button";
import { ModelsTable } from "@/features/models/components/models-table";
import { MODELS_COLUMN_KEYS } from "@/features/models/models-column-keys";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/models">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Models", ROUTES.models);
}

export default async function ModelsPage() {
  const t = await getTranslations("Models");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<ModelCreateButton />}
      />
      <Suspense
        fallback={
          <DataTablePlaceholder headers={MODELS_COLUMN_KEYS.map((key) => t(`columns.${key}`))} />
        }
      >
        <ModelsTable />
      </Suspense>
    </>
  );
}
