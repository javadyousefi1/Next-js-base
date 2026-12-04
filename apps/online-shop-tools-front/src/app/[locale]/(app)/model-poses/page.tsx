import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { ModelPosesManager } from "@/features/model-poses/components/model-poses-manager";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/model-poses">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "ModelPoses", ROUTES.modelPoses);
}

export default async function ModelPosesPage() {
  const t = await getTranslations("ModelPoses");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      <ModelPosesManager />
    </>
  );
}
