"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useClientActions } from "../hooks/use-client-actions";

/** Page-header button that opens the «موکل جدید» modal. */
export function ClientCreateButton() {
  const t = useTranslations("Clients");
  const actions = useClientActions();

  return (
    <Button size="lg" className="px-3.5 font-semibold" onClick={actions.create}>
      <PlusIcon data-icon="inline-start" />
      {t("create.button")}
    </Button>
  );
}
