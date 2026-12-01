"use client";

import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { useCreateBackgroundMutation } from "../backgrounds.api";
import { BACKGROUND_NAMES, type BackgroundName } from "../schemas/background.schema";

/** The create-background form inside `modal.open`: a name and one required image. */
export function useBackgroundForm() {
  const t = useTranslations("Backgrounds");
  const close = useModalClose();
  const [name, setName] = useState<BackgroundName>(BACKGROUND_NAMES[0]);
  const [image, setImage] = useState<File | null>(null);
  const [touched, setTouched] = useState(false);
  const create = useCreateBackgroundMutation();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!image) return;
    create.mutate({ name, image }, { onSuccess: close });
  };

  return {
    names: BACKGROUND_NAMES.map((value) => ({ value, label: value })),
    name,
    setName,
    image,
    setImage: (files: File[]) => setImage(files[0] ?? null),
    imageError: touched && !image ? t("form.imageRequired") : undefined,
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
    cancel: () => close(),
  };
}
