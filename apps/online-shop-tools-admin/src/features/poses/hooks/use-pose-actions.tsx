"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { PoseForm } from "../components/pose-form";

/** Toolbar action of the poses page: create (no edit/delete yet — ask before adding either). */
export function usePoseActions() {
  const t = useTranslations("Poses");

  const create = () => void modal.open(<PoseForm />, { title: t("form.createTitle") });

  return { create };
}
