"use client";

import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useState, type FormEvent } from "react";

import { ROUTES } from "@/config/routes";
import { useBackgroundsListQuery } from "@/features/backgrounds/backgrounds.api";
import { useCatalogItemsListQuery } from "@/features/catalog-items/catalog-items.api";
import {
  GENERATION_STRATEGIES,
  type GenerationStrategy,
} from "@/features/generations/schemas/generation.schema";
import { useModelPosesListQuery } from "@/features/model-poses/model-poses.api";
import { useModelsListQuery } from "@/features/models/models.api";
import { usePosesListQuery } from "@/features/poses/poses.api";

import { useCreateGenerationTestMutation } from "../generation-test.api";
import { generationTestSearchParams } from "../generation-test.search-params";
import {
  generationTestInputSchema,
  type GenerationTestInput,
} from "../schemas/generation-test.schema";

/** The newest this many of each list are offered; enough for testing. */
const PAGE = { page: 1, pageSize: 100 } as const;

/** The message shown under each picker the schema rejects. */
const ERROR_KEYS = {
  catalogId: "form.catalogRequired",
  modelId: "form.modelRequired",
  poseId: "form.poseRequired",
  backgroundId: "form.backgroundRequired",
} as const;

type Choices = Record<Exclude<keyof GenerationTestInput, "strategy">, string | null> & {
  strategy: GenerationStrategy;
};

/**
 * The test form: a completed catalog item (any seller's), a model, a pose and a background, each
 * picked by its picture. Submitting sends a free test generation to the real worker and AI, then
 * follows it through `?item=`.
 */
export function useGenerationTestForm() {
  const t = useTranslations("GenerationTest");
  const tGarment = useTranslations("Garment");
  const [, setQuery] = useQueryStates(generationTestSearchParams);
  const [choices, setChoices] = useState<Choices>({
    catalogId: null,
    modelId: null,
    poseId: null,
    backgroundId: null,
    strategy: "full-generation",
  });
  const [touched, setTouched] = useState(false);
  const create = useCreateGenerationTestMutation();

  const catalog = useCatalogItemsListQuery({ ...PAGE, status: "completed", ownerId: null });
  const models = useModelsListQuery(PAGE);
  const poses = usePosesListQuery({ ...PAGE, name: null });
  const backgrounds = useBackgroundsListQuery({ ...PAGE, name: null });
  const baseEdit = choices.strategy === "base-edit";
  const pairChosen = Boolean(choices.modelId && choices.poseId);
  const base = useModelPosesListQuery(
    { modelId: choices.modelId, poseId: choices.poseId },
    baseEdit && pairChosen,
  );
  const baseImageUrl = base.data?.items[0]?.imageUrl ?? null;

  const baseHint = (chosen: boolean, loading: boolean, found: boolean) => {
    if (!chosen) return t("form.pickModelPose");
    if (loading) return null;
    return found ? t("form.baseReady") : t("form.baseMissing");
  };

  const parsed = generationTestInputSchema.safeParse(choices);
  const errorOf = (field: keyof typeof ERROR_KEYS) =>
    touched && parsed.error?.issues.some(({ path }) => path[0] === field)
      ? t(ERROR_KEYS[field])
      : undefined;
  const pick = (field: Exclude<keyof Choices, "strategy">) => (value: string) =>
    setChoices((current) => ({ ...current, [field]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!parsed.success) return;
    create.mutate(parsed.data, { onSuccess: ({ id }) => void setQuery({ item: id }) });
  };

  return {
    pickers: [
      {
        id: "catalog",
        label: t("form.catalog"),
        aspect: "landscape" as const,
        isLoading: catalog.isPending,
        options: (catalog.data?.items ?? []).flatMap((item) =>
          item.resultUrl
            ? [
                {
                  value: item.id,
                  imageUrl: item.resultUrl,
                  label: [
                    item.garmentType && tGarment(`types.${item.garmentType}`),
                    item.material && tGarment(`materials.${item.material}`),
                  ]
                    .filter(Boolean)
                    .join(" · "),
                },
              ]
            : [],
        ),
        value: choices.catalogId,
        onChange: pick("catalogId"),
        error: errorOf("catalogId"),
      },
      {
        id: "model",
        label: t("form.model"),
        aspect: "portrait" as const,
        isLoading: models.isPending,
        options: (models.data?.items ?? []).map((model) => ({
          value: model.id,
          imageUrl: model.images.front,
          label: model.name,
        })),
        value: choices.modelId,
        onChange: pick("modelId"),
        error: errorOf("modelId"),
      },
      {
        id: "pose",
        label: t("form.pose"),
        aspect: "portrait" as const,
        isLoading: poses.isPending,
        options: (poses.data?.items ?? []).map((pose) => ({
          value: pose.id,
          imageUrl: pose.imageUrl,
          label: pose.name,
        })),
        value: choices.poseId,
        onChange: pick("poseId"),
        error: errorOf("poseId"),
      },
      {
        id: "background",
        label: t("form.background"),
        aspect: "landscape" as const,
        isLoading: backgrounds.isPending,
        options: (backgrounds.data?.items ?? []).map((background) => ({
          value: background.id,
          imageUrl: background.imageUrl,
          label: background.name,
        })),
        value: choices.backgroundId,
        onChange: pick("backgroundId"),
        error: errorOf("backgroundId"),
      },
    ],
    strategies: GENERATION_STRATEGIES.map((value) => ({
      value,
      label: t(`form.strategies.${value}`),
    })),
    strategy: choices.strategy,
    setStrategy: (strategy: GenerationStrategy) =>
      setChoices((current) => ({ ...current, strategy })),
    /** Only with `base-edit`: the chosen model's base photo in the chosen pose, if it has one. */
    base: baseEdit
      ? {
          hint: baseHint(pairChosen, base.isPending, Boolean(baseImageUrl)),
          imageUrl: baseImageUrl,
          missing: pairChosen && !base.isPending && !baseImageUrl,
          addHref: ROUTES.modelPoses,
        }
      : null,
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
  };
}
