"use client";

import { useModalClose } from "@repo/ui/hooks/use-modal-close";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";

import { useCreateModelMutation } from "../models.api";
import { MODEL_GENDERS, type ModelGender } from "../schemas/model.schema";

type Angle = "front" | "left" | "right";

/** The create-model form inside `modal.open`: name, gender, hijab and three angle photos. */
export function useModelForm() {
  const t = useTranslations("Models");
  const close = useModalClose();
  const [name, setName] = useState("");
  const [gender, setGender] = useState<ModelGender>(MODEL_GENDERS[0]);
  const [hasHijab, setHasHijab] = useState(false);
  const [images, setImages] = useState<Record<Angle, File | null>>({
    front: null,
    left: null,
    right: null,
  });
  const [touched, setTouched] = useState(false);
  const create = useCreateModelMutation();

  const setImage = (angle: Angle) => (files: File[]) =>
    setImages((current) => ({ ...current, [angle]: files[0] ?? null }));

  const missingImage = (angle: Angle) =>
    touched && !images[angle] ? t("form.imageRequired") : undefined;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    const trimmedName = name.trim();
    if (!trimmedName || !images.front || !images.left || !images.right) return;
    create.mutate(
      {
        name: trimmedName,
        gender,
        hasHijab,
        front: images.front,
        left: images.left,
        right: images.right,
      },
      { onSuccess: close },
    );
  };

  return {
    name,
    setName,
    nameError: touched && !name.trim() ? t("form.nameRequired") : undefined,
    genders: MODEL_GENDERS.map((value) => ({ value, label: t(`genders.${value}`) })),
    gender,
    setGender,
    hasHijab,
    setHasHijab,
    setFrontImage: setImage("front"),
    setLeftImage: setImage("left"),
    setRightImage: setImage("right"),
    frontError: missingImage("front"),
    leftError: missingImage("left"),
    rightError: missingImage("right"),
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
    cancel: () => close(),
  };
}
