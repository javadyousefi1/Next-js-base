"use client";

import { Button } from "@repo/ui/components/button";
import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Spinner } from "@repo/ui/components/spinner";
import { InfoIcon, LinkIcon } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId } from "react";

import { DialogHeading } from "@/components/feedback/dialog-design";

import { useInviteForm, type InviteDefaults } from "../hooks/use-invite-form";
import { InviteCreated } from "./invite-created";
import { InviteDurationPicker } from "./invite-duration-picker";

const INPUT = "h-9";

/** The create form, then the result step; rendered inside `modal.open` by `useInviteDialog`. */
export function InviteForm({ defaults }: { defaults: InviteDefaults }) {
  const t = useTranslations("ClientInvites");
  const tModal = useTranslations("Modal");
  const form = useInviteForm(defaults);
  const durationId = useId();

  if (form.created) {
    return <InviteCreated invite={form.created} onAnother={form.another} />;
  }

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-5">
      <DialogHeading title={t("form.title")} description={t("form.description")} />
      {/* The modal does not scroll: on a short screen the fields do (the buttons stay in view). */}
      <div className="-mx-1 flex max-h-[60vh] flex-col gap-5 overflow-y-auto px-1">
        {form.showInvitee && (
          <>
            <div className="grid grid-cols-2 gap-3">
              <Field data-invalid={form.errors.firstName ? true : undefined}>
                <FieldLabel htmlFor="invite-first-name">{t("form.firstName")}</FieldLabel>
                <Input
                  id="invite-first-name"
                  className={INPUT}
                  aria-invalid={form.errors.firstName ? true : undefined}
                  {...form.register("firstName")}
                />
                {form.errors.firstName && <FieldError>{form.errors.firstName}</FieldError>}
              </Field>
              <Field>
                <FieldLabel htmlFor="invite-last-name">{t("form.lastName")}</FieldLabel>
                <Input id="invite-last-name" className={INPUT} {...form.register("lastName")} />
              </Field>
            </div>
            <Field data-invalid={form.errors.phoneNumber ? true : undefined}>
              <FieldLabel htmlFor="invite-phone">{t("form.phoneNumber")}</FieldLabel>
              <Input
                id="invite-phone"
                dir="ltr"
                inputMode="tel"
                className={INPUT}
                placeholder="09123456789"
                aria-invalid={form.errors.phoneNumber ? true : undefined}
                {...form.register("phoneNumber")}
              />
              {form.errors.phoneNumber && <FieldError>{form.errors.phoneNumber}</FieldError>}
            </Field>
          </>
        )}
        <div className="flex flex-col gap-2">
          <span id={durationId} className="text-sm font-medium">
            {t("form.expiresInDays")}
          </span>
          <InviteDurationPicker days={form.days} onChange={form.pickDays} labelledBy={durationId} />
          <span className="text-xs text-muted-foreground">
            {t("form.expiryText", { days: form.days })}
          </span>
        </div>
        <Field data-invalid={form.errors.note ? true : undefined}>
          <FieldLabel htmlFor="invite-note">
            <span>
              {t("form.note")}{" "}
              <span className="font-normal text-muted-foreground">({t("form.noteHint")})</span>
            </span>
          </FieldLabel>
          <Input
            id="invite-note"
            className={INPUT}
            placeholder={t("form.notePlaceholder")}
            aria-invalid={form.errors.note ? true : undefined}
            {...form.register("note")}
          />
          {form.errors.note && <FieldError>{form.errors.note}</FieldError>}
        </Field>
        <div role="note" className="flex gap-2.5 rounded-[10px] border bg-card px-3.5 py-3">
          <InfoIcon className="mt-[3px] size-4 shrink-0" aria-hidden />
          <div className="flex flex-col">
            <span className="font-medium">{t("form.oneTimeTitle")}</span>
            <span className="text-[13px] text-muted-foreground">{t("form.oneTimeText")}</span>
          </div>
        </div>
      </div>
      {form.formError && (
        <p role="alert" className="text-sm text-destructive">
          {form.formError}
        </p>
      )}
      <div className="flex flex-wrap justify-end gap-2">
        <Button type="button" variant="outline" size="lg" className="px-4" onClick={form.cancel}>
          {tModal("cancel")}
        </Button>
        <Button
          type="submit"
          size="lg"
          className="gap-2 px-4 font-semibold"
          disabled={form.isSubmitting}
        >
          {form.isSubmitting ? <Spinner data-icon="inline-start" /> : <LinkIcon />}
          {t("form.create")}
        </Button>
      </div>
    </form>
  );
}
