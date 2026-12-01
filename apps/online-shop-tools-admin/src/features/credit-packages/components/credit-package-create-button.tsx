"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCreditPackageActions } from "../hooks/use-credit-package-actions";

export function CreditPackageCreateButton() {
  const t = useTranslations("CreditPackages");
  const actions = useCreditPackageActions();

  return (
    <Button onClick={actions.create}>
      <PlusIcon data-icon="inline-start" />
      {t("create")}
    </Button>
  );
}
