"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { BackgroundForm } from "../components/background-form";

/** Toolbar action of the backgrounds page: create (no edit/delete yet — ask before adding either). */
export function useBackgroundActions() {
  const t = useTranslations("Backgrounds");

  const create = () => void modal.open(<BackgroundForm />, { title: t("form.createTitle") });

  return { create };
}
