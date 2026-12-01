import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { PoseCreateButton } from "@/features/poses/components/pose-create-button";
import { PosesTable } from "@/features/poses/components/poses-table";
import { PosesToolbar } from "@/features/poses/components/poses-toolbar";
import { POSES_COLUMN_KEYS } from "@/features/poses/poses-column-keys";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/poses">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Poses", ROUTES.poses);
}

export default async function PosesPage() {
  const t = await getTranslations("Poses");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<PoseCreateButton />}
      />
      <div className="flex flex-col gap-4">
        <Suspense fallback={<DataTableToolbarPlaceholder search={false} />}>
          <PosesToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder headers={POSES_COLUMN_KEYS.map((key) => t(`columns.${key}`))} />
          }
        >
          <PosesTable />
        </Suspense>
      </div>
    </>
  );
}
