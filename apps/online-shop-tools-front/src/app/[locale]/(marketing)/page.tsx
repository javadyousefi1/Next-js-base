import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";

import { ROUTES } from "@/config/routes";
import { StudioLanding } from "@/features/landing/components/studio-landing";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({ params }: PageProps<"/[locale]">): Promise<Metadata> {
  const locale = await getLocaleParam(params);
  const t = await getTranslations({ locale, namespace: "Landing" });
  return {
    ...(await pageMetadata(locale, "Landing", ROUTES.landing)),
    title: { absolute: t("brand") },
    description: t("intro"),
    robots: { index: true, follow: true },
  };
}

/** Public landing page, outside the authenticated shell. */
export default function LandingPage() {
  return <StudioLanding />;
}
