"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { FileDropzone } from "@repo/ui/components/file-dropzone";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { Spinner } from "@repo/ui/components/spinner";
import { FlaskConicalIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useCatalogTestForm } from "../hooks/use-catalog-test-form";

const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 10 * 1024 * 1024;

/** Audience + up to three photos → a free test item processed by the real worker and AI. */
export function CatalogTestForm() {
  const t = useTranslations("CatalogTest");
  const form = useCatalogTestForm();

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="catalog-test-audience">{t("form.audience")}</FieldLabel>
              <Select
                items={form.audiences}
                value={form.audience}
                onValueChange={(value) => value && form.setAudience(value)}
              >
                <SelectTrigger id="catalog-test-audience" className="w-full sm:w-64">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {form.audiences.map((audience) => (
                    <SelectItem key={audience.value} value={audience.value}>
                      {audience.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <div className="grid gap-4 md:grid-cols-3">
              {form.views.map((view) => (
                <Field key={view.view} data-invalid={form.photosError ? true : undefined}>
                  <FieldLabel htmlFor={`catalog-test-${view.view}`}>{view.label}</FieldLabel>
                  <FileDropzone
                    id={`catalog-test-${view.view}`}
                    accept={IMAGE_ACCEPT}
                    maxSize={MAX_IMAGE_SIZE}
                    invalid={Boolean(form.photosError)}
                    onFiles={view.onFiles}
                    labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
                  />
                </Field>
              ))}
            </div>
            {form.photosError && <FieldError>{form.photosError}</FieldError>}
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
