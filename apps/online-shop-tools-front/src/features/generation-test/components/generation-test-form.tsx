"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent } from "@repo/ui/components/card";
import { Field, FieldGroup, FieldLabel } from "@repo/ui/components/field";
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
import Image from "next/image";

import { ImagePicker } from "@/components/image-picker";
import { Link } from "@/i18n/navigation";

import { useGenerationTestForm } from "../hooks/use-generation-test-form";

/** A catalog item, a model, a pose and a background → a free test picture made by the real worker and AI. */
export function GenerationTestForm() {
  const t = useTranslations("GenerationTest");
  const form = useGenerationTestForm();

  return (
    <Card>
      <CardContent>
        <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
          <FieldGroup>
            <Field>
              <FieldLabel htmlFor="generation-test-strategy">{t("form.strategy")}</FieldLabel>
              <Select
                items={form.strategies}
                value={form.strategy}
                onValueChange={(value) => value && form.setStrategy(value)}
              >
                <SelectTrigger id="generation-test-strategy" className="w-full max-w-sm">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {form.strategies.map((strategy) => (
                    <SelectItem key={strategy.value} value={strategy.value}>
                      {strategy.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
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
          {form.base && (
            <div className="flex items-start gap-3 rounded-lg border p-3 text-sm">
              {form.base.imageUrl && (
                <Image
                  src={form.base.imageUrl}
                  alt={t("form.baseReady")}
                  width={80}
                  height={120}
                  unoptimized
                  className="aspect-2/3 w-20 rounded-md border bg-white object-contain"
                />
              )}
              <div className="flex flex-col gap-1">
                {form.base.hint && <p>{form.base.hint}</p>}
                {form.base.missing && (
                  <Link
                    href={form.base.addHref}
                    className="text-primary underline-offset-4 hover:underline"
                  >
                    {t("form.addBase")}
                  </Link>
                )}
              </div>
            </div>
          )}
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
