"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useModelActions } from "../hooks/use-model-actions";

export function ModelCreateButton() {
  const t = useTranslations("Models");
  const actions = useModelActions();

  return (
    <Button onClick={actions.create}>
      <PlusIcon data-icon="inline-start" />
      {t("create")}
    </Button>
  );
}
