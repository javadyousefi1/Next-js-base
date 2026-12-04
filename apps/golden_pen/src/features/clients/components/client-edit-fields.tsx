"use client";

import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Textarea } from "@repo/ui/components/textarea";
import { cn } from "@repo/ui/lib/utils";
import { useTranslations } from "next-intl";

import type { useClientEditForm } from "../hooks/use-client-edit-form";
import { ClientSelect } from "./client-select";

const INPUT = "h-9";

type ClientEditFieldsProps = {
  edit: ReturnType<typeof useClientEditForm>;
};

/** «اطلاعات موکل»: the editable fields of the sheet, in the design's order (name, type + source, id + phone, email, address, subject). */
export function ClientEditFields({ edit }: ClientEditFieldsProps) {
  const t = useTranslations("Clients");
  const { fields, typeItems, referralItems } = edit;
  const { register, errors, labels } = fields;

  return (
    <div className="flex flex-col gap-3.5">
      <h3 className="text-sm font-semibold">{t("sheet.infoTitle")}</h3>
      <Field data-invalid={errors.displayName ? true : undefined}>
        <FieldLabel htmlFor="client-sheet-name">{labels.name}</FieldLabel>
        <Input
          id="client-sheet-name"
          className={INPUT}
          aria-invalid={errors.displayName ? true : undefined}
          {...register("displayName")}
        />
        {errors.displayName && <FieldError>{errors.displayName}</FieldError>}
      </Field>
      <div className="grid grid-cols-2 gap-3">
        <ClientSelect
          label={t("form.type")}
          items={typeItems}
          value={fields.type}
          onChange={fields.chooseType}
        />
        <ClientSelect
          label={t("form.referralSource")}
          placeholder={t("form.referralSourcePlaceholder")}
          items={referralItems}
          value={fields.referralSource}
          onChange={fields.chooseReferralSource}
        />
      </div>
      <div className="grid grid-cols-2 items-start gap-3">
        <Field className="min-w-0" data-invalid={errors.nationalId ? true : undefined}>
          <FieldLabel htmlFor="client-sheet-national-id">{labels.nationalId}</FieldLabel>
          <Input
            id="client-sheet-national-id"
            dir="ltr"
            inputMode="numeric"
            className={cn(INPUT, "text-end")}
            aria-invalid={errors.nationalId ? true : undefined}
            {...register("nationalId")}
          />
          {errors.nationalId && <FieldError>{errors.nationalId}</FieldError>}
        </Field>
        <Field className="min-w-0" data-invalid={errors.phoneNumber ? true : undefined}>
          <FieldLabel htmlFor="client-sheet-phone">{t("form.phoneNumber")}</FieldLabel>
          <Input
            id="client-sheet-phone"
            dir="ltr"
            inputMode="tel"
            className={cn(INPUT, "text-end")}
            aria-invalid={errors.phoneNumber ? true : undefined}
            {...register("phoneNumber")}
          />
          {errors.phoneNumber && <FieldError>{errors.phoneNumber}</FieldError>}
        </Field>
      </div>
      <Field data-invalid={errors.email ? true : undefined}>
        <FieldLabel htmlFor="client-sheet-email">{t("sheet.email")}</FieldLabel>
        <Input
          id="client-sheet-email"
          dir="ltr"
          inputMode="email"
          className={cn(INPUT, "text-end")}
          placeholder="name@example.com"
          aria-invalid={errors.email ? true : undefined}
          {...register("email")}
        />
        {errors.email && <FieldError>{errors.email}</FieldError>}
      </Field>
      <Field data-invalid={errors.address ? true : undefined}>
        <FieldLabel htmlFor="client-sheet-address">{t("sheet.address")}</FieldLabel>
        <Textarea
          id="client-sheet-address"
          rows={2}
          className="min-h-14 resize-y"
          placeholder={t("sheet.notSet")}
          aria-invalid={errors.address ? true : undefined}
          {...register("address")}
        />
        {errors.address && <FieldError>{errors.address}</FieldError>}
      </Field>
      <Field data-invalid={errors.intakeSubject ? true : undefined}>
        <FieldLabel htmlFor="client-sheet-subject">{t("sheet.intakeSubject")}</FieldLabel>
        <Textarea
          id="client-sheet-subject"
          rows={3}
          className="min-h-23 resize-y"
          placeholder={t("sheet.notSet")}
          aria-invalid={errors.intakeSubject ? true : undefined}
          {...register("intakeSubject")}
        />
        {errors.intakeSubject && <FieldError>{errors.intakeSubject}</FieldError>}
      </Field>
    </div>
  );
}
