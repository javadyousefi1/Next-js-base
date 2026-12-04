"use client";

import { ROUTES } from "@/config/routes";
import { useInviteSummaryQuery } from "@/features/client-invites/client-invites.api";
import { useClientsSummaryQuery } from "@/features/clients/clients.api";

const numberFormat = new Intl.NumberFormat("fa-IR");

/**
 * The count badge of an ACTIVE sidebar child (`undefined`: none, or still loading): the clients
 * total on the list, the active links on the invites page. The queries run only for that page, so
 * nobody else (a super-admin) calls the lawyer API.
 */
export function useNavCount(href: string) {
  const clients = useClientsSummaryQuery(
    { q: "", period: null, view: null },
    { enabled: href === ROUTES.clients },
  );
  const invites = useInviteSummaryQuery({ enabled: href === ROUTES.clientInvites });
  const count = {
    [ROUTES.clients]: clients.data?.total,
    [ROUTES.clientInvites]: invites.data?.active,
  }[href];

  return count === undefined ? undefined : numberFormat.format(count);
}
