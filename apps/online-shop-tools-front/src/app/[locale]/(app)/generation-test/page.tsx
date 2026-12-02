import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { GenerationTestForm } from "@/features/generation-test/components/generation-test-form";
import { GenerationTestRun } from "@/features/generation-test/components/generation-test-run";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/generation-test">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "GenerationTest", ROUTES.generationTest);
}

export default async function GenerationTestPage() {
  const t = await getTranslations("GenerationTest");

  return (
    <>
      <PageHeader title={t("title")} description={t("description")} />
      {/* Both read `?item=` (useQueryStates) → need a Suspense boundary. */}
      <div className="flex flex-col gap-4">
        <Suspense>
          <GenerationTestForm />
        </Suspense>
        <Suspense>
          <GenerationTestRun />
        </Suspense>
      </div>
    </>
  );
}
