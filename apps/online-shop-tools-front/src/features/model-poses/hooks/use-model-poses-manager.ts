"use client";

import { modal } from "@repo/ui/lib/modal";
import { useTranslations } from "next-intl";
import { useState, type FormEvent } from "react";
import { toast } from "sonner";

import { useModelsListQuery } from "@/features/models/models.api";
import { usePosesListQuery } from "@/features/poses/poses.api";

import {
  useDeleteModelPoseMutation,
  useModelPosesListQuery,
  useUploadModelPoseMutation,
} from "../model-poses.api";
import { modelPoseUploadSchema, type ModelPose } from "../schemas/model-pose.schema";

/** The newest this many models and poses are offered; enough for an admin panel. */
const PAGE = { page: 1, pageSize: 100 } as const;

type Choices = { modelId: string | null; poseId: string | null; image: File | null };

/** The message shown under each field the schema rejects. */
const ERROR_KEYS = {
  modelId: "form.modelRequired",
  poseId: "form.poseRequired",
  image: "form.imageRequired",
} as const;

/**
 * The base-photo page: pick a model and a pose, see the pair's current photo, upload a new one
 * (it replaces the old), and the list of every base photo with delete. "Replace" on a list item
 * selects its model and pose in the form.
 */
export function useModelPosesManager() {
  const t = useTranslations("ModelPoses");
  const [choices, setChoices] = useState<Choices>({ modelId: null, poseId: null, image: null });
  const [touched, setTouched] = useState(false);
  // Bumped after a save, so the file dropzone remounts empty.
  const [formKey, setFormKey] = useState(0);
  const upload = useUploadModelPoseMutation();
  const remove = useDeleteModelPoseMutation();

  const models = useModelsListQuery(PAGE);
  const poses = usePosesListQuery({ ...PAGE, name: null });
  const all = useModelPosesListQuery({ modelId: null, poseId: null });
  const items = all.data?.items ?? [];
  const current = items.find(
    (row) => row.modelId === choices.modelId && row.poseId === choices.poseId,
  );

  const parsed = modelPoseUploadSchema.safeParse(choices);
  const errorOf = (field: keyof Choices) =>
    touched && parsed.error?.issues.some(({ path }) => path[0] === field)
      ? t(ERROR_KEYS[field])
      : undefined;
  const pick = (field: "modelId" | "poseId") => (value: string) =>
    setChoices((state) => ({ ...state, [field]: value }));

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setTouched(true);
    if (!parsed.success) return;
    upload.mutate(parsed.data, {
      onSuccess: () => {
        toast.success(t(current ? "form.replaced" : "form.saved"));
        setChoices((state) => ({ ...state, image: null }));
        setTouched(false);
        setFormKey((key) => key + 1);
      },
    });
  };

  const confirmDelete = async (row: ModelPose) => {
    const answer = await modal.confirm(
      t("delete.text", { model: row.modelName ?? "", pose: row.poseName ?? "" }),
      {
        variant: "destructive",
        title: t("delete.title"),
        actionButton: { type: "destructive", label: t("delete.action") },
        onAction: async (action) => {
          if (action === "yes") await remove.mutateAsync(row.id);
        },
      },
    );
    if (answer === "yes") toast.success(t("delete.success"));
  };

  return {
    formKey,
    pickers: [
      {
        id: "model",
        label: t("form.model"),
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
    ],
    currentImageUrl: current?.imageUrl ?? null,
    submitLabel: t(current ? "form.replace" : "form.save"),
    setImage: (files: File[]) => setChoices((state) => ({ ...state, image: files[0] ?? null })),
    imageError: errorOf("image"),
    formError: upload.error ? t("form.error", { message: upload.error.message }) : null,
    isSubmitting: upload.isPending,
    onSubmit: submit,

    isLoadingList: all.isPending,
    listError: all.error ? t("list.error", { message: all.error.message }) : null,
    items: items.map((row) => ({
      id: row.id,
      imageUrl: row.imageUrl,
      label: [row.modelName, row.poseName].filter(Boolean).join(" · "),
      onReplace: () => setChoices({ modelId: row.modelId, poseId: row.poseId, image: null }),
      onDelete: () => void confirmDelete(row),
    })),
  };
}
