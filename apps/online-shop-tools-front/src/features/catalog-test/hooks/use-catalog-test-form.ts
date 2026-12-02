"use client";

import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useState, type FormEvent } from "react";

import { CATALOG_AUDIENCES } from "@/features/catalog-items/schemas/catalog-item.schema";
import { useColorsQuery } from "@/features/colors/colors.api";

import { useCreateCatalogTestMutation } from "../catalog-test.api";
import { catalogTestSearchParams } from "../catalog-test.search-params";
import {
  CATALOG_VIEWS,
  catalogTestInputSchema,
  type CatalogAudience,
  type CatalogView,
} from "../schemas/catalog-test.schema";
import { useGarmentFields } from "./use-garment-fields";

/** The message shown under each field the schema rejects. */
const ERROR_KEYS = {
  garmentType: "form.garmentTypeRequired",
  material: "form.materialRequired",
  color: "form.colorRequired",
  photos: "form.imageRequired",
} as const;

/**
 * The test form: audience, garment type, material and color, and up to three photos (front, back, worn).
 * Submitting sends a free test item to the real worker and AI, then follows it through `?item=`.
 */
export function useCatalogTestForm() {
  const t = useTranslations("CatalogTest");
  const tAudience = useTranslations("CatalogItems.audiences");
  const [, setQuery] = useQueryStates(catalogTestSearchParams);
  const [audience, setAudience] = useState<CatalogAudience>(CATALOG_AUDIENCES[0]);
  const garment = useGarmentFields();
  const [color, setColor] = useState<string | null>(null);
  const colors = useColorsQuery();
  const [photos, setPhotos] = useState<Record<CatalogView, File | null>>({
    front: null,
    back: null,
    worn: null,
  });
  const [touched, setTouched] = useState(false);
  const create = useCreateCatalogTestMutation();

  const parsed = catalogTestInputSchema.safeParse({
    audience,
    garmentType: garment.garmentType,
    material: garment.material,
    color,
    ...photos,
  });
  // A field's message, once the admin tried to submit and that field has a problem.
  const errorOf = (field: keyof typeof ERROR_KEYS) =>
    touched && parsed.error?.issues.some(({ path }) => path[0] === field)
      ? t(ERROR_KEYS[field])
      : undefined;

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!parsed.success) return;
    create.mutate(parsed.data, { onSuccess: ({ id }) => void setQuery({ item: id }) });
  };

  return {
    audiences: CATALOG_AUDIENCES.map((value) => ({ value, label: tAudience(value) })),
    audience,
    setAudience,
    garment,
    color,
    setColor,
    colors: (colors.data ?? []).map(({ key, name, hex }) => ({
      value: key,
      label: name,
      swatch: hex,
    })),
    colorsError: colors.error ? t("form.colorsError", { message: colors.error.message }) : null,
    views: CATALOG_VIEWS.map((view) => ({
      view,
      label: t(`views.${view}`),
      /** The chosen photo's name, shown in its drop box; the prompt otherwise. */
      title: photos[view]?.name ?? t("form.dropImage"),
      onFiles: (files: File[]) =>
        setPhotos((current) => ({ ...current, [view]: files[0] ?? null })),
    })),
    errors: {
      garmentType: errorOf("garmentType"),
      material: errorOf("material"),
      color: errorOf("color"),
      photos: errorOf("photos"),
    },
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
  };
}
