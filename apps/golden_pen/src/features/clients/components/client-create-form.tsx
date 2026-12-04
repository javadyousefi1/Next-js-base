"use client";

import { Button } from "@repo/ui/components/button";
import { DialogFooter } from "@repo/ui/components/dialog";
import { Spinner } from "@repo/ui/components/spinner";
import { useTranslations } from "next-intl";

import { useCreateClientForm } from "../hooks/use-create-client-form";
import { ClientFormFields } from "./client-form-fields";

/** «موکل جدید» inside `modal.open` (opened by `useClientActions`; it closes itself). */
export function ClientCreateForm() {
  const t = useTranslations("Clients");
  const tModal = useTranslations("Modal");
  const form = useCreateClientForm();

  return (
    <form onSubmit={form.onSubmit} noValidate className="flex flex-col gap-4">
      {/* The modal does not scroll: on a short screen the fields do (the footer stays in view). */}
      <div className="-mx-1 max-h-[60vh] overflow-y-auto px-1">
        <ClientFormFields fields={form.fields} idPrefix="new-client" />
      </div>
      {form.invitationRequired && (
        <div
          role="alert"
          className="flex flex-col items-start gap-2 rounded-lg border border-warning/40 bg-warning/10 p-3 text-sm"
        >
          <p>{t("create.invitationRequired")}</p>
          <Button type="button" size="sm" variant="outline" onClick={form.openInvite}>
            {t("create.createInvite")}
          </Button>
        </div>
      )}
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
          {t("create.submit")}
        </Button>
      </DialogFooter>
    </form>
  );
}
