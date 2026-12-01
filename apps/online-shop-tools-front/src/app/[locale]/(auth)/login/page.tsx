import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@repo/ui/components/card";
import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { ROUTES } from "@/config/routes";
import { OtpLoginForm } from "@/features/auth/components/otp-login-form";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/login">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "Auth", ROUTES.login);
}

export default async function LoginPage() {
  const t = await getTranslations("Auth");

  return (
    <main className="flex min-h-svh items-center justify-center bg-muted/40 p-4">
      <Card className="w-full max-w-sm">
        <CardHeader>
          <CardTitle className="text-xl">
            <h1>{t("title")}</h1>
          </CardTitle>
          <CardDescription>{t("description")}</CardDescription>
        </CardHeader>
        <CardContent>
          {/* The form reads `?callbackUrl=` (useSearchParams) → needs a Suspense boundary. */}
          <Suspense>
            <OtpLoginForm />
          </Suspense>
        </CardContent>
      </Card>
    </main>
  );
}
