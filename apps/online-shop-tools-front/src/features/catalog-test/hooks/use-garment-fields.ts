"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";

import {
  GARMENT_CATEGORIES,
  GARMENT_MATERIALS,
  GARMENT_TYPES,
  garmentTypesOf,
  type GarmentCategory,
  type GarmentMaterial,
  type GarmentType,
} from "@/features/catalog-items/schemas/garment";

/** The garment selects of the test form: category → type (of that category) and material. */
export function useGarmentFields() {
  const t = useTranslations("Garment");
  const [category, setCategory] = useState<GarmentCategory | null>(null);
  const [garmentType, setGarmentType] = useState<GarmentType | null>(null);
  const [material, setMaterial] = useState<GarmentMaterial | null>(null);

  const changeCategory = (next: GarmentCategory | null) => {
    setCategory(next);
    // A type from another category no longer fits.
    if (garmentType && GARMENT_TYPES[garmentType] !== next) setGarmentType(null);
  };

  return {
    category,
    setCategory: changeCategory,
    categories: GARMENT_CATEGORIES.map((value) => ({ value, label: t(`categories.${value}`) })),
    garmentType,
    setGarmentType,
    types: (category ? garmentTypesOf(category) : []).map((value) => ({
      value,
      label: t(`types.${value}`),
    })),
    material,
    setMaterial,
    materials: GARMENT_MATERIALS.map((value) => ({ value, label: t(`materials.${value}`) })),
  };
}
