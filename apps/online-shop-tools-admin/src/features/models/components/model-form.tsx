"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { FileDropzone } from "@repo/ui/components/file-dropzone";
import { Input } from "@repo/ui/components/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { Spinner } from "@repo/ui/components/spinner";
import { Switch } from "@repo/ui/components/switch";
import { useTranslations } from "next-intl";

import { useModelForm } from "../hooks/use-model-form";

const IMAGE_ACCEPT = ["image/jpeg", "image/png", "image/webp"];
const MAX_IMAGE_SIZE = 5 * 1024 * 1024;

/** Create form, rendered inside `modal.open` by the models page. */
export function ModelForm() {
  const t = useTranslations("Models");
  const tModal = useTranslations("Modal");
  const form = useModelForm();

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <Field data-invalid={form.nameError ? true : undefined}>
          <FieldLabel htmlFor="model-name">{t("form.name")}</FieldLabel>
          <Input
            id="model-name"
            value={form.name}
            onChange={(event) => form.setName(event.target.value)}
            aria-invalid={form.nameError ? true : undefined}
          />
          {form.nameError && <FieldError>{form.nameError}</FieldError>}
        </Field>
        <Field>
          <FieldLabel htmlFor="model-gender">{t("form.gender")}</FieldLabel>
          <Select
            items={form.genders}
            value={form.gender}
            onValueChange={(value) => value && form.setGender(value)}
          >
            <SelectTrigger id="model-gender" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {form.genders.map((gender) => (
                <SelectItem key={gender.value} value={gender.value}>
                  {gender.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </Field>
        <Field orientation="horizontal">
          <FieldLabel htmlFor="model-hijab">{t("form.hasHijab")}</FieldLabel>
          <Switch id="model-hijab" checked={form.hasHijab} onCheckedChange={form.setHasHijab} />
        </Field>
        <Field data-invalid={form.frontError ? true : undefined}>
          <FieldLabel htmlFor="model-front">{t("form.front")}</FieldLabel>
          <FileDropzone
            id="model-front"
            accept={IMAGE_ACCEPT}
            maxSize={MAX_IMAGE_SIZE}
            invalid={Boolean(form.frontError)}
            onFiles={form.setFrontImage}
            labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
          />
          {form.frontError && <FieldError>{form.frontError}</FieldError>}
        </Field>
        <Field data-invalid={form.leftError ? true : undefined}>
          <FieldLabel htmlFor="model-left">{t("form.left")}</FieldLabel>
          <FileDropzone
            id="model-left"
            accept={IMAGE_ACCEPT}
            maxSize={MAX_IMAGE_SIZE}
            invalid={Boolean(form.leftError)}
            onFiles={form.setLeftImage}
            labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
          />
          {form.leftError && <FieldError>{form.leftError}</FieldError>}
        </Field>
        <Field data-invalid={form.rightError ? true : undefined}>
          <FieldLabel htmlFor="model-right">{t("form.right")}</FieldLabel>
          <FileDropzone
            id="model-right"
            accept={IMAGE_ACCEPT}
            maxSize={MAX_IMAGE_SIZE}
            invalid={Boolean(form.rightError)}
            onFiles={form.setRightImage}
            labels={{ title: t("form.dropImage"), hint: t("form.imageHint") }}
          />
          {form.rightError && <FieldError>{form.rightError}</FieldError>}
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
