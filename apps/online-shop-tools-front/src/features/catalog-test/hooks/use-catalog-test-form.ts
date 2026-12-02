"use client";

import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useState, type FormEvent } from "react";

import { CATALOG_AUDIENCES } from "@/features/catalog-items/schemas/catalog-item.schema";

import { useCreateCatalogTestMutation } from "../catalog-test.api";
import { catalogTestSearchParams } from "../catalog-test.search-params";
import {
  CATALOG_VIEWS,
  catalogTestInputSchema,
  type CatalogAudience,
  type CatalogView,
} from "../schemas/catalog-test.schema";

/**
 * The test form: audience + up to three photos (front, back, worn). Submitting sends a free test
 * item to the real worker and AI, then follows it through `?item=`.
 */
export function useCatalogTestForm() {
  const t = useTranslations("CatalogTest");
  const tAudience = useTranslations("CatalogItems.audiences");
  const [, setQuery] = useQueryStates(catalogTestSearchParams);
  const [audience, setAudience] = useState<CatalogAudience>(CATALOG_AUDIENCES[0]);
  const [photos, setPhotos] = useState<Record<CatalogView, File | null>>({
    front: null,
    back: null,
    worn: null,
  });
  const [touched, setTouched] = useState(false);
  const create = useCreateCatalogTestMutation();

  const input = { audience, ...photos };
  const valid = catalogTestInputSchema.safeParse(input).success;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!valid) return;
    create.mutate(input, { onSuccess: ({ id }) => void setQuery({ item: id }) });
  };

  return {
    audiences: CATALOG_AUDIENCES.map((value) => ({ value, label: tAudience(value) })),
    audience,
    setAudience,
    views: CATALOG_VIEWS.map((view) => ({
      view,
      label: t(`views.${view}`),
      onFiles: (files: File[]) =>
        setPhotos((current) => ({ ...current, [view]: files[0] ?? null })),
    })),
    photosError: touched && !valid ? t("form.imageRequired") : undefined,
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
  };
}
