"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { FileDropzone } from "@repo/ui/components/file-dropzone";
import { Spinner } from "@repo/ui/components/spinner";
import { FlaskConicalIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCatalogTestForm } from "../hooks/use-catalog-test-form";
import { OptionSelect } from "./option-select";

const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

/** Audience, garment type, material and color, and up to three photos → a free test item processed by the real worker and AI. */
export function CatalogTestForm() {
  const t = useTranslations("CatalogTest");
  const form = useCatalogTestForm();

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
              <OptionSelect
                id="catalog-test-audience"
                label={t("form.audience")}
                options={form.audiences}
                value={form.audience}
                onChange={form.setAudience}
              />
              <OptionSelect
                id="catalog-test-category"
                label={t("form.category")}
                placeholder={t("form.categoryPlaceholder")}
                options={form.garment.categories}
                value={form.garment.category}
                onChange={form.garment.setCategory}
              />
              <OptionSelect
                id="catalog-test-type"
                label={t("form.garmentType")}
                placeholder={t("form.garmentTypePlaceholder")}
                options={form.garment.types}
                value={form.garment.garmentType}
                onChange={form.garment.setGarmentType}
                error={form.errors.garmentType}
              />
              <OptionSelect
                id="catalog-test-material"
                label={t("form.material")}
                placeholder={t("form.materialPlaceholder")}
                options={form.garment.materials}
                value={form.garment.material}
                onChange={form.garment.setMaterial}
                error={form.errors.material}
              />
              <OptionSelect
                id="catalog-test-color"
                label={t("form.color")}
                placeholder={t("form.colorPlaceholder")}
                options={form.colors}
                value={form.color}
                onChange={form.setColor}
                error={form.errors.color ?? form.colorsError ?? undefined}
              />
            </div>
            <div className="grid gap-4 md:grid-cols-3">
              {form.views.map((view) => (
                <Field key={view.view} data-invalid={form.errors.photos ? true : undefined}>
                  <FieldLabel htmlFor={`catalog-test-${view.view}`}>{view.label}</FieldLabel>
                  <FileDropzone
                    id={`catalog-test-${view.view}`}
                    accept={IMAGE_ACCEPT}
                    maxSize={MAX_IMAGE_SIZE}
                    invalid={Boolean(form.errors.photos)}
                    onFiles={view.onFiles}
                    labels={{ title: view.title, hint: t("form.imageHint") }}
                  />
                </Field>
              ))}
            </div>
            {form.errors.photos && <FieldError>{form.errors.photos}</FieldError>}
          </FieldGroup>
          {form.formError && (
            <p role="alert" className="text-sm text-destructive">
              {form.formError}
            </p>
          )}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">{t("form.free")}</p>
            <Button type="submit" disabled={form.isSubmitting}>
              {form.isSubmitting ? (
                <Spinner data-icon="inline-start" />
              ) : (
                <FlaskConicalIcon data-icon="inline-start" />
              )}
              {t("form.submit")}
            </Button>
          </div>
        </form>
      </CardContent>
    </Card>
  );
}
