"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { CreditPackageForm } from "../components/credit-package-form";
import { useSetCreditPackageActiveMutation } from "../credit-packages.api";
import type { CreditPackage } from "../schemas/credit-package.schema";

/** Actions of the credit-packages page: create, and toggle active/inactive per row. */
export function useCreditPackageActions() {
  const t = useTranslations("CreditPackages");
  const setActive = useSetCreditPackageActiveMutation();

  return {
    create: () => void modal.open(<CreditPackageForm />, { title: t("form.createTitle") }),
    toggleActive: (pack: CreditPackage) => setActive.mutate({ id: pack.id, active: !pack.active }),
    isToggling: (pack: CreditPackage) => setActive.isPending && setActive.variables?.id === pack.id,
  };
}
