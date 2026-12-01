"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Spinner } from "@repo/ui/components/spinner";
import { useTranslations } from "next-intl";

import { useCreditPackageForm } from "../hooks/use-credit-package-form";

export function CreditPackageForm() {
  const t = useTranslations("CreditPackages");
  const tModal = useTranslations("Modal");
  const form = useCreditPackageForm();

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      <FieldGroup>
        <Field data-invalid={form.nameError ? true : undefined}>
          <FieldLabel htmlFor="package-name">{t("form.name")}</FieldLabel>
          <Input
            id="package-name"
            aria-invalid={form.nameError ? true : undefined}
            {...form.register("name")}
          />
          {form.nameError && <FieldError>{form.nameError}</FieldError>}
        </Field>
        <Field data-invalid={form.creditsError ? true : undefined}>
          <FieldLabel htmlFor="package-credits">{t("form.credits")}</FieldLabel>
          <Input
            id="package-credits"
            type="number"
            dir="ltr"
            aria-invalid={form.creditsError ? true : undefined}
            {...form.register("credits")}
          />
          {form.creditsError && <FieldError>{form.creditsError}</FieldError>}
        </Field>
        <Field data-invalid={form.priceError ? true : undefined}>
          <FieldLabel htmlFor="package-price">{t("form.priceToman")}</FieldLabel>
          <Input
            id="package-price"
            type="number"
            dir="ltr"
            aria-invalid={form.priceError ? true : undefined}
            {...form.register("priceToman")}
          />
          {form.priceError && <FieldError>{form.priceError}</FieldError>}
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
