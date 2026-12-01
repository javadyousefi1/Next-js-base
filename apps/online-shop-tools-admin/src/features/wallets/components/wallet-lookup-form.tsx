"use client";

import { Button } from "@repo/ui/components/button";
import { Input } from "@repo/ui/components/input";
import { SearchIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useWalletLookup } from "../hooks/use-wallet-lookup";
import { WalletDetail } from "./wallet-detail";

export function WalletLookupForm() {
  const t = useTranslations("Wallets");
  const lookup = useWalletLookup();

  return (
    <div className="flex flex-col gap-6">
      <form onSubmit={lookup.onSubmit} className="flex max-w-lg gap-2">
        <Input
          dir="ltr"
          placeholder={t("userIdPlaceholder")}
          value={lookup.draft}
          onChange={(event) => lookup.setDraft(event.target.value)}
        />
        <Button type="submit">
          <SearchIcon data-icon="inline-start" />
          {t("search")}
        </Button>
      </form>
      {lookup.userId ? <WalletDetail userId={lookup.userId} /> : null}
    </div>
  );
}
