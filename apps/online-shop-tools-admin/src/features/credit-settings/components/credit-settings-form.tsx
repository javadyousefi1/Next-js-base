"use client";

import { Button } from "@repo/ui/components/button";
import { Field, FieldDescription, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Spinner } from "@repo/ui/components/spinner";
import { useTranslations } from "next-intl";

import { QueryError } from "@/components/feedback/query-error";

import { useCreditSettingsForm } from "../hooks/use-credit-settings-form";

export function CreditSettingsForm() {
  const t = useTranslations("CreditSettings");
  const form = useCreditSettingsForm();

  if (form.isError) return <QueryError onRetry={form.retry} />;
  if (form.isLoading) return <Skeleton className="h-64 w-full max-w-md" />;

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex max-w-md flex-col gap-4">
      <FieldGroup>
        <Field>
          <FieldLabel htmlFor="catalog-cost">{t("catalogCost")}</FieldLabel>
          <Input id="catalog-cost" type="number" dir="ltr" {...form.register("catalogCost")} />
          <FieldDescription>{t("catalogCostHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="generation-cost">{t("generationCost")}</FieldLabel>
          <Input
            id="generation-cost"
            type="number"
            dir="ltr"
            {...form.register("generationCost")}
          />
          <FieldDescription>{t("generationCostHint")}</FieldDescription>
        </Field>
        <Field>
          <FieldLabel htmlFor="signup-bonus">{t("signupBonus")}</FieldLabel>
          <Input id="signup-bonus" type="number" dir="ltr" {...form.register("signupBonus")} />
          <FieldDescription>{t("signupBonusHint")}</FieldDescription>
        </Field>
      </FieldGroup>
      <Button type="submit" disabled={form.isSubmitting} className="self-start">
        {form.isSubmitting && <Spinner data-icon="inline-start" />}
        {t("save")}
      </Button>
    </form>
  );
}
