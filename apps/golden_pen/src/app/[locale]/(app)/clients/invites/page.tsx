import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense } from "react";

import { DataTablePlaceholder } from "@/components/data-table/data-table-placeholder";
import { DataTableToolbarPlaceholder } from "@/components/data-table/data-table-toolbar-placeholder";
import { PageHeader } from "@/components/layout/page-header";
import { ROUTES } from "@/config/routes";
import { CLIENT_INVITES_COLUMN_KEYS } from "@/features/client-invites/client-invites-column-keys";
import { ClientInvitesTable } from "@/features/client-invites/components/client-invites-table";
import { ClientInvitesToolbar } from "@/features/client-invites/components/client-invites-toolbar";
import { InviteCreateButton } from "@/features/client-invites/components/invite-create-button";
import { InviteGuide } from "@/features/client-invites/components/invite-guide";
import { getLocaleParam } from "@/i18n/params";
import { pageMetadata } from "@/lib/seo/metadata";

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/clients/invites">): Promise<Metadata> {
  return pageMetadata(await getLocaleParam(params), "ClientInvites", ROUTES.clientInvites);
}

export default async function ClientInvitesPage() {
  const t = await getTranslations("ClientInvites");

  return (
    <>
      <PageHeader
        title={t("title")}
        description={t("description")}
        actions={<InviteCreateButton />}
      />
      <InviteGuide />
      <div className="flex flex-col gap-3">
        <Suspense fallback={<DataTableToolbarPlaceholder variant="roomy" />}>
          <ClientInvitesToolbar />
        </Suspense>
        <Suspense
          fallback={
            <DataTablePlaceholder
              variant="roomy"
              headers={CLIENT_INVITES_COLUMN_KEYS.map((key) => t(`columns.${key}`))}
            />
          }
        >
          <ClientInvitesTable />
        </Suspense>
      </div>
    </>
  );
}
