"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@repo/ui/components/field";
import { Input } from "@repo/ui/components/input";
import { Spinner } from "@repo/ui/components/spinner";
import { Textarea } from "@repo/ui/components/textarea";
import { useTranslations } from "next-intl";

import { useInviteForm, type InviteDefaults } from "../hooks/use-invite-form";
import { InviteCreated } from "./invite-created";

/** The create form, then the result step; rendered inside `modal.open` by `useInviteDialog`. */
export function InviteForm({ defaults }: { defaults: InviteDefaults }) {
  const t = useTranslations("ClientInvites");
  const tModal = useTranslations("Modal");
  const form = useInviteForm(defaults);

  if (form.created) {
    return <InviteCreated inviteUrl={form.created.inviteUrl} onAnother={form.another} />;
  }

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      {/* The modal does not scroll: on a short screen the fields do (the footer stays in view). */}
      <FieldGroup className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
        <div className="grid grid-cols-2 gap-3">
          <Field data-invalid={form.errors.firstName ? true : undefined}>
            <FieldLabel htmlFor="invite-first-name">{t("form.firstName")}</FieldLabel>
            <Input
              id="invite-first-name"
              aria-invalid={form.errors.firstName ? true : undefined}
              {...form.register("firstName")}
            />
            {form.errors.firstName && <FieldError>{form.errors.firstName}</FieldError>}
          </Field>
          <Field>
            <FieldLabel htmlFor="invite-last-name">{t("form.lastName")}</FieldLabel>
            <Input id="invite-last-name" {...form.register("lastName")} />
          </Field>
        </div>
        <Field data-invalid={form.errors.phoneNumber ? true : undefined}>
          <FieldLabel htmlFor="invite-phone">{t("form.phoneNumber")}</FieldLabel>
          <Input
            id="invite-phone"
            dir="ltr"
            inputMode="tel"
            placeholder="09123456789"
            aria-invalid={form.errors.phoneNumber ? true : undefined}
            {...form.register("phoneNumber")}
          />
          <FieldDescription>{t("form.phoneHint")}</FieldDescription>
          {form.errors.phoneNumber && <FieldError>{form.errors.phoneNumber}</FieldError>}
        </Field>
        <Field data-invalid={form.errors.expiresInDays ? true : undefined}>
          <FieldLabel htmlFor="invite-expires">{t("form.expiresInDays")}</FieldLabel>
          <Input
            id="invite-expires"
            dir="ltr"
            inputMode="numeric"
            aria-invalid={form.errors.expiresInDays ? true : undefined}
            {...form.register("expiresInDays")}
          />
          <FieldDescription>{t("form.expiresHint")}</FieldDescription>
          {form.errors.expiresInDays && <FieldError>{form.errors.expiresInDays}</FieldError>}
        </Field>
        <Field data-invalid={form.errors.note ? true : undefined}>
          <FieldLabel htmlFor="invite-note">{t("form.note")}</FieldLabel>
          <Textarea
            id="invite-note"
            rows={2}
            aria-invalid={form.errors.note ? true : undefined}
            {...form.register("note")}
          />
          <FieldDescription>{t("form.noteHint")}</FieldDescription>
          {form.errors.note && <FieldError>{form.errors.note}</FieldError>}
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
