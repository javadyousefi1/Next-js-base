"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { FieldGroup } from "@repo/ui/components/field";
import { Spinner } from "@repo/ui/components/spinner";
import { FlaskConicalIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { useGenerationTestForm } from "../hooks/use-generation-test-form";
import { ImagePicker } from "./image-picker";

/** A catalog item, a model, a pose and a background → a free test picture made by the real worker and AI. */
export function GenerationTestForm() {
  const t = useTranslations("GenerationTest");
  const form = useGenerationTestForm();

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            {form.pickers.map((picker) => (
              <ImagePicker
                key={picker.id}
                id={`generation-test-${picker.id}`}
                label={picker.label}
                aspect={picker.aspect}
                isLoading={picker.isLoading}
                emptyText={t("form.empty")}
                options={picker.options}
                value={picker.value}
                onChange={picker.onChange}
                error={picker.error}
              />
            ))}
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
