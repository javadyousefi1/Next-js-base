"use client";

import { TABLE_URL_OPTIONS, tableSearchParams } from "@repo/table/search-params";
import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";

import { useInviteSummaryQuery } from "../client-invites.api";
import { statusTabParser } from "../client-invites.search-params";
import { INVITE_TABS, inviteTabSchema, type InviteSummary } from "../schemas/invite.schema";

const numberFormat = new Intl.NumberFormat("fa-IR");

const COUNT_KEYS: Record<(typeof INVITE_TABS)[number], keyof InviteSummary> = {
  all: "total",
  active: "active",
  used: "used",
  closed: "expiredAndRevoked",
};

/** The status tabs above the table: the `status` URL key (default tab left out), their labels and counts. */
export function useInviteStatusTab() {
  const t = useTranslations("ClientInvites");
  const summary = useInviteSummaryQuery();
  const [{ status }, setParams] = useQueryStates(
    { status: statusTabParser, page: tableSearchParams.page },
    TABLE_URL_OPTIONS,
  );

  return {
    value: status,
    tabs: INVITE_TABS.map((value) => {
      const count = summary.data?.[COUNT_KEYS[value]];
      return {
        value,
        label: t(`tabs.${value}`),
        count: count === undefined ? "" : numberFormat.format(count),
      };
    }),
    // A tab change goes back to the first page.
    select: (value: unknown) => {
      const tab = inviteTabSchema.safeParse(value);
      if (tab.success) void setParams({ status: tab.data, page: 1 });
    },
  };
}
