"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";

import { ModelForm } from "../components/model-form";

/** Toolbar action of the models page: create (no edit/delete yet — ask before adding either). */
export function useModelActions() {
  const t = useTranslations("Models");

  const create = () => void modal.open(<ModelForm />, { title: t("form.createTitle") });

  return { create };
}
