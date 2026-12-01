"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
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
import { useTranslations } from "next-intl";

import { useBackgroundForm } from "../hooks/use-background-form";

/** Create form, rendered inside `modal.open` by the backgrounds page. */
export function BackgroundForm() {
  const t = useTranslations("Backgrounds");
  const tModal = useTranslations("Modal");
  const form = useBackgroundForm();

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="background-name">{t("form.name")}</FieldLabel>
          <Select
            items={form.names}
            value={form.name}
            onValueChange={(value) => value && form.setName(value)}
          >
            <SelectTrigger id="background-name" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {form.names.map((name) => (
                <SelectItem key={name.value} value={name.value}>
                  {name.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field data-invalid={form.imageError ? true : undefined}>
          <FieldLabel htmlFor="background-image">{t("form.image")}</FieldLabel>
          <FileDropzone
            id="background-image"
            accept={["image/jpeg", "image/png", "image/webp"]}
            maxSize={5 * 1024 * 1024}
            invalid={Boolean(form.imageError)}
            onFiles={form.setImage}
            labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
          />
          {form.imageError && <FieldError>{form.imageError}</FieldError>}
        </Field>
      </FieldGroup>
      {form.formError && (
        <p role="alert" className="text-sm text-destructive">
          {form.formError}
        </p>
      )}
      <DialogFooter>
        <Button type="button" variant="outline" onClick={form.cancel}>
          {tModal("cancel")}
        </Button>
        <Button type="submit" disabled={form.isSubmitting}>
          {form.isSubmitting && <Spinner data-icon="inline-start" />}
          {t("form.create")}
        </Button>
      </DialogFooter>
    </form>
  );
}
