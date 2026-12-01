"use client";

import { Button } from "@repo/ui/components/button";
import { Card, CardContent, CardHeader, CardTitle } from "@repo/ui/components/card";
import { Field, FieldError, FieldGroup, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Skeleton } from "@repo/ui/components/skeleton";
import { Spinner } from "@repo/ui/components/spinner";
import { useTranslations } from "next-intl";

import { QueryError } from "@/components/feedback/query-error";

import { useAdjustWalletForm } from "../hooks/use-adjust-wallet-form";
import { useWalletQuery } from "../wallets.api";

export function WalletDetail({ userId }: { userId: string }) {
  const t = useTranslations("Wallets");
  const query = useWalletQuery(userId);
  const form = useAdjustWalletForm(userId);

  if (query.isError) return <QueryError onRetry={() => void query.refetch()} />;
  if (query.isPending) return <Skeleton className="h-48 w-full max-w-lg" />;

  const wallet = query.data;

  return (
    <div className="flex max-w-lg flex-col gap-4">
      <Card>
        <CardHeader>
          <CardTitle>{t("balance", { balance: wallet.balance.toLocaleString("fa-IR") })}</CardTitle>
        </CardHeader>
        <CardContent className="text-sm text-muted-foreground">
          {t("costs", {
            catalog: wallet.costs.catalog.toLocaleString("fa-IR"),
            generation: wallet.costs.generation.toLocaleString("fa-IR"),
          })}
        </CardContent>
      </Card>

      <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
        <FieldGroup>
          <Field data-invalid={form.amountError ? true : undefined}>
            <FieldLabel htmlFor="adjust-amount">{t("adjust.amount")}</FieldLabel>
            <Input
              id="adjust-amount"
              type="number"
              dir="ltr"
              aria-invalid={form.amountError ? true : undefined}
              {...form.register("amount")}
            />
            {form.amountError && <FieldError>{form.amountError}</FieldError>}
          </Field>
          <Field data-invalid={form.noteError ? true : undefined}>
            <FieldLabel htmlFor="adjust-note">{t("adjust.note")}</FieldLabel>
            <Input
              id="adjust-note"
              aria-invalid={form.noteError ? true : undefined}
              {...form.register("note")}
            />
            {form.noteError && <FieldError>{form.noteError}</FieldError>}
          </Field>
        </FieldGroup>
        {form.formError && (
          <p role="alert" className="text-sm text-destructive">
            {form.formError}
          </p>
        )}
        <Button type="submit" disabled={form.isSubmitting} className="self-start">
          {form.isSubmitting && <Spinner data-icon="inline-start" />}
          {t("adjust.submit")}
        </Button>
      </form>
    </div>
  );
}
