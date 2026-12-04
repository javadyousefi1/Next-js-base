"use client";

import { Tabs, TabsList, TabsTrigger } from "@repo/ui/components/tabs";
import { useTranslations } from "next-intl";

import { useInviteStatusTab } from "../hooks/use-invite-status-tab";

/** The status tabs above the table, each with its count from the summary. */
export function InviteStatusTabs() {
  const t = useTranslations("ClientInvites");
  const status = useInviteStatusTab();

  return (
    <Tabs value={status.value} onValueChange={status.select}>
      <TabsList aria-label={t("tabsLabel")} className="max-w-full overflow-x-auto">
        {status.tabs.map((tab) => (
          <TabsTrigger key={tab.value} value={tab.value} className="gap-2 px-3">
            {tab.label}
            <span className="min-w-4 text-xs text-muted-foreground tabular-nums">{tab.count}</span>
          </TabsTrigger>
        ))}
      </TabsList>
    </Tabs>
  );
}
