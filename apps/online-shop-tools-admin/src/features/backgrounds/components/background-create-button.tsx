"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useBackgroundActions } from "../hooks/use-background-actions";

export function BackgroundCreateButton() {
  const t = useTranslations("Backgrounds");
  const actions = useBackgroundActions();

  return (
    <Button onClick={actions.create}>
      <PlusIcon data-icon="inline-start" />
      {t("create")}
    </Button>
  );
}
