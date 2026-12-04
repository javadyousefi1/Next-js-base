"use client";

import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Textarea } from "@repo/ui/components/textarea";
import { cn } from "@repo/ui/lib/utils";
import { Building2Icon, PlusIcon, UserIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import type { useCreateClientForm } from "../hooks/use-create-client-form";
import { CLIENT_TYPES } from "../schemas/client.schema";

const TYPE_ICONS = { "1": UserIcon, "2": Building2Icon } as const;

const TYPE_CHIP =
  "flex cursor-pointer items-center gap-2.5 rounded-[10px] border p-3 has-checked:border-muted-foreground has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

const INPUT = "h-9";

type ClientCreateFieldsProps = {
  form: ReturnType<typeof useCreateClientForm>;
};

/** The «موکل جدید» fields: type picker, name, id + phone side by side, email, case subject, address (on demand). */
export function ClientCreateFields({ form }: ClientCreateFieldsProps) {
  const t = useTranslations("Clients.form");
  const { register, errors, labels } = form.fields;

  return (
    <FieldGroup className="gap-5">
      <FieldSet className="gap-2">
        <FieldLegend variant="label" className="mb-0">
          {t("type")}
        </FieldLegend>
        <div className="grid grid-cols-2 gap-2">
          {CLIENT_TYPES.map((value) => {
            const Icon = TYPE_ICONS[value];
            return (
              <label key={value} className={TYPE_CHIP}>
                <input type="radio" value={value} className="sr-only" {...register("type")} />
                <Icon className="size-[18px] shrink-0" aria-hidden />
                <span className="flex flex-col leading-snug">
                  <span className="font-semibold">{t(`types.${value}`)}</span>
                  <span className="text-xs text-muted-foreground">{t(`typeHints.${value}`)}</span>
                </span>
              </label>
            );
          })}
        </div>
      </FieldSet>
      <Field data-invalid={errors.displayName ? true : undefined}>
        <FieldLabel htmlFor="new-client-name">
          <span>
            {labels.name} <RequiredMark />
          </span>
        </FieldLabel>
        <Input
          id="new-client-name"
          className={INPUT}
          placeholder={labels.namePlaceholder}
          aria-invalid={errors.displayName ? true : undefined}
          {...register("displayName")}
        />
        {errors.displayName && (
          <FieldError className="text-[13px]">{errors.displayName}</FieldError>
        )}
      </Field>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field className="min-w-0" data-invalid={errors.nationalId ? true : undefined}>
          <FieldLabel htmlFor="new-client-national-id">
            <span>
              {labels.nationalId} <RequiredMark />
            </span>
          </FieldLabel>
          <Input
            id="new-client-national-id"
            dir="ltr"
            inputMode="numeric"
            className={cn(INPUT, "text-end")}
            placeholder={labels.nationalIdPlaceholder}
            aria-invalid={errors.nationalId ? true : undefined}
            {...register("nationalId")}
          />
          {errors.nationalId ? (
            <FieldError className="text-xs">{errors.nationalId}</FieldError>
          ) : (
            <FieldDescription className="text-xs">{t("digitsHint")}</FieldDescription>
          )}
        </Field>
        <Field className="min-w-0" data-invalid={errors.phoneNumber ? true : undefined}>
          <FieldLabel htmlFor="new-client-phone">
            <span>
              {t("phoneNumber")} <RequiredMark />
            </span>
          </FieldLabel>
          <Input
            id="new-client-phone"
            dir="ltr"
            inputMode="tel"
            className={cn(INPUT, "text-end")}
            placeholder="09123456789"
            aria-invalid={errors.phoneNumber ? true : undefined}
            {...register("phoneNumber")}
          />
          {errors.phoneNumber ? (
            <FieldError className="text-xs">{errors.phoneNumber}</FieldError>
          ) : (
            <FieldDescription className="text-xs">{t("phoneHint")}</FieldDescription>
          )}
        </Field>
      </div>
      <Field data-invalid={errors.email ? true : undefined}>
        <FieldLabel htmlFor="new-client-email">
          <span>
            {t("email")} <OptionalMark />
          </span>
        </FieldLabel>
        <Input
          id="new-client-email"
          dir="ltr"
          inputMode="email"
          className={cn(INPUT, "text-end")}
          placeholder="name@example.com"
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        {errors.email && <FieldError className="text-[13px]">{errors.email}</FieldError>}
      </Field>
      <Field data-invalid={errors.intakeSubject ? true : undefined}>
        <FieldLabel htmlFor="new-client-subject">
          <span>
            {t("intakeSubject")} <OptionalMark />
          </span>
        </FieldLabel>
        <Textarea
          id="new-client-subject"
          rows={3}
          className="min-h-20 resize-y"
          placeholder={t("intakeSubjectPlaceholder")}
          aria-invalid={errors.intakeSubject ? true : undefined}
          {...register("intakeSubject")}
        />
        {errors.intakeSubject && (
          <FieldError className="text-[13px]">{errors.intakeSubject}</FieldError>
        )}
      </Field>
      {form.showAddress ? (
        <Field data-invalid={errors.address ? true : undefined}>
          <FieldLabel htmlFor="new-client-address">
            <span>
              {t("addressLabel")} <OptionalMark />
            </span>
          </FieldLabel>
          <Textarea
            id="new-client-address"
            rows={2}
            className="min-h-14 resize-y"
            placeholder={t("addressPlaceholder")}
            aria-invalid={errors.address ? true : undefined}
            {...register("address")}
          />
          {errors.address && <FieldError className="text-[13px]">{errors.address}</FieldError>}
        </Field>
      ) : (
        <button
          type="button"
          className="inline-flex h-7 items-center gap-1.5 self-start text-[13px] text-foreground/85 hover:text-foreground"
          onClick={form.addAddress}
        >
          <PlusIcon className="size-3.5" aria-hidden />
          {t("addAddress")}
        </button>
      )}
    </FieldGroup>
  );
}

function RequiredMark() {
  return (
    <span className="text-destructive" aria-hidden>
      *
    </span>
  );
}

function OptionalMark() {
  const t = useTranslations("Clients.form");

  return <span className="font-normal text-muted-foreground">({t("optional")})</span>;
}
