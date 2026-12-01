"use client";

import { Button } from "@repo/ui/components/button";
import { PlusIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { usePoseActions } from "../hooks/use-pose-actions";

export function PoseCreateButton() {
  const t = useTranslations("Poses");
  const actions = usePoseActions();

  return (
    <Button onClick={actions.create}>
      <PlusIcon data-icon="inline-start" />
      {t("create")}
    </Button>
  );
}
