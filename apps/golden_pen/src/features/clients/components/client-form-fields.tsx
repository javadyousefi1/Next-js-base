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
import { useTranslations } from "next-intl";

import type { useClientFields } from "../hooks/use-client-fields";
import { CLIENT_TYPES } from "../schemas/client.schema";

type ClientFormFieldsProps = {
  fields: ReturnType<typeof useClientFields>;
  /** Unique per form on the page (the dialog and the sheet can both be open). */
  idPrefix: string;
};

const TYPE_CHIP =
  "flex cursor-pointer flex-col gap-0.5 rounded-lg border p-3 text-sm has-checked:border-ring has-checked:bg-muted has-focus-visible:ring-3 has-focus-visible:ring-ring/50";

/** The client's fields: type, name, id, phone, then the optional ones. Used by the create dialog and the sheet. */
export function ClientFormFields({ fields, idPrefix }: ClientFormFieldsProps) {
  const t = useTranslations("Clients.form");
  const { register, errors, labels } = fields;

  return (
    <FieldGroup>
      <FieldSet>
        <FieldLegend variant="label">{t("type")}</FieldLegend>
        <div className="grid grid-cols-2 gap-2">
          {CLIENT_TYPES.map((value) => (
            <label key={value} className={TYPE_CHIP}>
              <input type="radio" value={value} className="sr-only" {...register("type")} />
              <span className="font-medium">{t(`types.${value}`)}</span>
              <span className="text-xs text-muted-foreground">{t(`typeHints.${value}`)}</span>
            </label>
          ))}
        </div>
      </FieldSet>
      <Field data-invalid={errors.displayName ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-name`}>{labels.name}</FieldLabel>
        <Input
          id={`${idPrefix}-name`}
          placeholder={labels.namePlaceholder}
          aria-invalid={errors.displayName ? true : undefined}
          {...register("displayName")}
        />
        {errors.displayName && <FieldError>{errors.displayName}</FieldError>}
      </Field>
      <Field data-invalid={errors.nationalId ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-national-id`}>{labels.nationalId}</FieldLabel>
        <Input
          id={`${idPrefix}-national-id`}
          dir="ltr"
          inputMode="numeric"
          placeholder={labels.nationalIdPlaceholder}
          aria-invalid={errors.nationalId ? true : undefined}
          {...register("nationalId")}
        />
        <FieldDescription>{t("digitsHint")}</FieldDescription>
        {errors.nationalId && <FieldError>{errors.nationalId}</FieldError>}
      </Field>
      <Field data-invalid={errors.phoneNumber ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-phone`}>{t("phoneNumber")}</FieldLabel>
        <Input
          id={`${idPrefix}-phone`}
          dir="ltr"
          inputMode="tel"
          placeholder="09123456789"
          aria-invalid={errors.phoneNumber ? true : undefined}
          {...register("phoneNumber")}
        />
        {errors.phoneNumber && <FieldError>{errors.phoneNumber}</FieldError>}
      </Field>
      <Field data-invalid={errors.email ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-email`}>{t("email")}</FieldLabel>
        <Input
          id={`${idPrefix}-email`}
          dir="ltr"
          inputMode="email"
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        {errors.email && <FieldError>{errors.email}</FieldError>}
      </Field>
      <Field data-invalid={errors.referralSource ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-source`}>{t("referralSource")}</FieldLabel>
        <Input
          id={`${idPrefix}-source`}
          placeholder={t("referralSourcePlaceholder")}
          aria-invalid={errors.referralSource ? true : undefined}
          {...register("referralSource")}
        />
        {errors.referralSource && <FieldError>{errors.referralSource}</FieldError>}
      </Field>
      <Field data-invalid={errors.intakeSubject ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-subject`}>{t("intakeSubject")}</FieldLabel>
        <Textarea
          id={`${idPrefix}-subject`}
          rows={2}
          aria-invalid={errors.intakeSubject ? true : undefined}
          {...register("intakeSubject")}
        />
        {errors.intakeSubject && <FieldError>{errors.intakeSubject}</FieldError>}
      </Field>
      <Field data-invalid={errors.address ? true : undefined}>
        <FieldLabel htmlFor={`${idPrefix}-address`}>{t("address")}</FieldLabel>
        <Textarea
          id={`${idPrefix}-address`}
          rows={2}
          aria-invalid={errors.address ? true : undefined}
          {...register("address")}
        />
        {errors.address && <FieldError>{errors.address}</FieldError>}
      </Field>
    </FieldGroup>
  );
}
