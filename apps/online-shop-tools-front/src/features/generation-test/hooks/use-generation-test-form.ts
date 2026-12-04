"use client";

import { useTranslations } from "next-intl";
import { useQueryStates } from "nuqs";
import { useState, type FormEvent } from "react";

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
 * picked by its picture (with `base-edit`: one base photo instead of the model and the pose). Submitting sends a free test generation to the real worker and AI, then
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
    // The new strategy is the one being tested; the old one stays one click away.
    strategy: "base-edit",
  });
  const [touched, setTouched] = useState(false);
  const create = useCreateGenerationTestMutation();

  const catalog = useCatalogItemsListQuery({ ...PAGE, status: "completed", ownerId: null });
  const models = useModelsListQuery(PAGE);
  const poses = usePosesListQuery({ ...PAGE, name: null });
  const backgrounds = useBackgroundsListQuery({ ...PAGE, name: null });
  const baseEdit = choices.strategy === "base-edit";
  // With base-edit, the model and the pose come from one base photo (`model_poses`).
  const bases = useModelPosesListQuery({ modelId: null, poseId: null }, baseEdit);
  const baseRows = bases.data?.items ?? [];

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
        emptyText: t("form.empty"),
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
      ...(baseEdit
        ? [
            {
              id: "base",
              label: t("form.base"),
              aspect: "portrait" as const,
              isLoading: bases.isPending,
              emptyText: t("form.baseEmpty"),
              options: baseRows.map((row) => ({
                value: row.id,
                imageUrl: row.imageUrl,
                label: [row.modelName, row.poseName].filter(Boolean).join(" · "),
              })),
              value:
                baseRows.find(
                  (row) => row.modelId === choices.modelId && row.poseId === choices.poseId,
                )?.id ?? null,
              onChange: (id: string) => {
                const row = baseRows.find((base) => base.id === id);
                if (row)
                  setChoices((current) => ({
                    ...current,
                    modelId: row.modelId,
                    poseId: row.poseId,
                  }));
              },
              error: errorOf("modelId") || errorOf("poseId") ? t("form.baseRequired") : undefined,
            },
          ]
        : [
            {
              id: "model",
              emptyText: t("form.empty"),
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
              emptyText: t("form.empty"),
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
          ]),
      {
        id: "background",
        emptyText: t("form.empty"),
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
    // The model and pose are picked differently in each strategy: start them over.
    setStrategy: (strategy: GenerationStrategy) =>
      setChoices((current) => ({ ...current, strategy, modelId: null, poseId: null })),
    formError: create.error ? t("form.error", { message: create.error.message }) : null,
    isSubmitting: create.isPending,
    onSubmit: submit,
  };
}
