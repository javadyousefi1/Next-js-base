"use client";

import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { useCreatePoseMutation } from "../poses.api";
import { POSE_NAMES, type PoseName } from "../schemas/pose.schema";

/** The create-pose form inside `modal.open`: a name and one required image. */
export function usePoseForm() {
  const t = useTranslations("Poses");
  const close = useModalClose();
  const [name, setName] = useState<PoseName>(POSE_NAMES[0]);
  const [image, setImage] = useState<File | null>(null);
  const [touched, setTouched] = useState(false);
  const create = useCreatePoseMutation();

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!image) return;
    create.mutate({ name, image }, { onSuccess: close });
  };

  return {
    names: POSE_NAMES.map((value) => ({ value, label: value })),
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
