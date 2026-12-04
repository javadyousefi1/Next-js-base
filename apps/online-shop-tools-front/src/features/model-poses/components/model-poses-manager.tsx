"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { FileDropzone } from "@repo/ui/components/file-dropzone";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Spinner } from "@repo/ui/components/spinner";
import { RefreshCwIcon, Trash2Icon, UploadIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import Image from "next/image";

import { ImagePicker } from "@/components/image-picker";

import { useModelPosesManager } from "../hooks/use-model-poses-manager";

/** Upload or replace the base photo of a model in a pose, and every base photo below it. */
export function ModelPosesManager() {
  const t = useTranslations("ModelPoses");
  const page = useModelPosesManager();

  return (
    <div className="flex flex-col gap-4">
      <Card>
        <CardContent>
          <form onSubmit={page.onSubmit} noValidate className="flex flex-col gap-4">
            <FieldGroup>
              {page.pickers.map((picker) => (
                <ImagePicker
                  key={picker.id}
                  id={`model-pose-${picker.id}`}
                  label={picker.label}
                  aspect="portrait"
                  isLoading={picker.isLoading}
                  emptyText={t("form.empty")}
                  options={picker.options}
                  value={picker.value}
                  onChange={picker.onChange}
                  error={picker.error}
                />
              ))}
              <div className="grid gap-4 md:grid-cols-[10rem_1fr]">
                <div className="flex flex-col gap-1">
                  <span className="text-sm font-medium">{t("form.current")}</span>
                  {page.currentImageUrl ? (
                    <Image
                      src={page.currentImageUrl}
                      alt={t("form.current")}
                      width={160}
                      height={240}
                      unoptimized
                      className="aspect-2/3 w-40 rounded-md border bg-white object-contain"
                    />
                  ) : (
                    <div className="flex aspect-2/3 w-40 items-center justify-center rounded-md border border-dashed p-2 text-center text-xs text-muted-foreground">
                      {t("form.none")}
                    </div>
                  )}
                </div>
                <Field data-invalid={page.imageError ? true : undefined}>
                  <FieldLabel htmlFor="model-pose-image">{t("form.image")}</FieldLabel>
                  <FileDropzone
                    key={page.formKey}
                    id="model-pose-image"
                    accept={["image/jpeg", "image/png", "image/webp"]}
                    maxSize={5 * 1024 * 1024}
                    invalid={Boolean(page.imageError)}
                    onFiles={page.setImage}
                    labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
                  />
                  {page.imageError && <FieldError>{page.imageError}</FieldError>}
                </Field>
              </div>
            </FieldGroup>
            {page.formError && (
              <p role="alert" className="text-sm text-destructive">
                {page.formError}
              </p>
            )}
            <div className="flex justify-end">
              <Button type="submit" disabled={page.isSubmitting}>
                {page.isSubmitting ? (
                  <Spinner data-icon="inline-start" />
                ) : (
                  <UploadIcon data-icon="inline-start" />
                )}
                {page.submitLabel}
              </Button>
            </div>
          </form>
        </CardContent>
      </Card>

      <Card>
        <CardContent className="flex flex-col gap-3">
          <h2 className="font-semibold">{t("list.title")}</h2>
          {page.isLoadingList && <Skeleton className="h-48 rounded-lg" />}
          {page.listError && (
            <p role="alert" className="text-sm text-destructive">
              {page.listError}
            </p>
          )}
          {!page.isLoadingList && page.items.length === 0 && (
            <p className="text-sm text-muted-foreground">{t("list.empty")}</p>
          )}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4 lg:grid-cols-6">
            {page.items.map((item) => (
              <figure key={item.id} className="flex flex-col gap-1 rounded-lg border p-1">
                <Image
                  src={item.imageUrl}
                  alt={item.label}
                  width={200}
                  height={300}
                  unoptimized
                  className="aspect-2/3 w-full rounded-md bg-white object-contain"
                />
                <figcaption className="truncate px-1 text-xs text-muted-foreground">
                  {item.label}
                </figcaption>
                <div className="flex justify-end gap-1">
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("list.replace")}
                    onClick={item.onReplace}
                  >
                    <RefreshCwIcon />
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon-sm"
                    aria-label={t("delete.action")}
                    onClick={item.onDelete}
                  >
                    <Trash2Icon />
                  </Button>
                </div>
              </figure>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
