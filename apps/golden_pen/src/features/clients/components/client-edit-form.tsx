"use client";

import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button, buttonVariants } from "@repo/ui/components/button";
import { SheetFooter } from "@repo/ui/components/sheet";
import { Spinner } from "@repo/ui/components/spinner";
import { PhoneIcon, Trash2Icon, Undo2Icon } from "lucide-react";
import { useTranslations } from "next-intl";

import { IdentityStatusBadge } from "@/features/identity-requests/components/identity-status-badge";
import { formatJalaliDate } from "@/lib/format-date";

import type { useClientActions } from "../hooks/use-client-actions";
import { useClientEditForm } from "../hooks/use-client-edit-form";
import type { ClientDetail } from "../schemas/client.schema";
import { ClientFormFields } from "./client-form-fields";

type ClientEditFormProps = {
  client: ClientDetail;
  actions: ReturnType<typeof useClientActions>;
  onClose: () => void;
};

/** Summary header, the editable fields, and the footer: remove / restore, and cancel / save when the form changed. */
export function ClientEditForm({ client, actions, onClose }: ClientEditFormProps) {
  const t = useTranslations("Clients");
  const edit = useClientEditForm(client);
  const isPending = actions.pendingId === client.id;

  return (
    <form
      onSubmit={edit.onSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      data-testid="client-sheet"
    >
      <div className="flex flex-1 flex-col gap-5 overflow-y-auto px-4">
        <div className="flex items-center gap-3">
          <Avatar className="size-14">
            <AvatarFallback className="text-lg">{client.displayName.slice(0, 1)}</AvatarFallback>
          </Avatar>
          <div className="flex min-w-0 flex-col gap-1">
            <p className="truncate font-heading text-base font-medium">{client.displayName}</p>
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant="secondary">{t(`types.${client.type}`)}</Badge>
              {client.isClientDeleted && <Badge variant="destructive">{t("sheet.removed")}</Badge>}
            </div>
          </div>
        </div>
        <dl className="grid grid-cols-2 gap-3 rounded-lg bg-muted/40 p-3 text-sm">
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{t("sheet.createdAt")}</dt>
            <dd>{formatJalaliDate(client.createdAt)}</dd>
          </div>
          <div className="flex flex-col gap-1">
            <dt className="text-xs text-muted-foreground">{t("sheet.identity")}</dt>
            <dd>
              <IdentityStatusBadge status={client.identityStatus} />
            </dd>
          </div>
        </dl>
        <a
          href={`tel:${client.phoneNumber}`}
          className={buttonVariants({ variant: "outline", size: "sm", className: "w-fit" })}
        >
          <PhoneIcon data-icon="inline-start" />
          {t("sheet.call")}
        </a>
        <ClientFormFields fields={edit.fields} idPrefix="client-sheet" />
        {edit.formError && (
          <p role="alert" className="text-sm text-destructive">
            {edit.formError}
          </p>
        )}
      </div>
      <SheetFooter className="flex-row flex-wrap items-center justify-between">
        {client.isClientDeleted ? (
          <Button
            type="button"
            variant="outline"
            disabled={isPending}
            onClick={() => actions.restore(client)}
          >
            {isPending ? (
              <Spinner data-icon="inline-start" />
            ) : (
              <Undo2Icon data-icon="inline-start" />
            )}
            {t("actions.restore")}
          </Button>
        ) : (
          <Button
            type="button"
            variant="destructive"
            disabled={isPending}
            onClick={() => void actions.remove(client).then((removed) => removed && onClose())}
          >
            <Trash2Icon data-icon="inline-start" />
            {t("actions.remove")}
          </Button>
        )}
        <div className="flex items-center gap-2">
          {edit.isDirty && (
            <span className="text-xs text-muted-foreground">{t("sheet.unsaved")}</span>
          )}
          <Button type="button" variant="outline" onClick={edit.isDirty ? edit.reset : onClose}>
            {edit.isDirty ? t("sheet.discard") : t("sheet.close")}
          </Button>
          <Button type="submit" disabled={!edit.isDirty || edit.isSubmitting}>
            {edit.isSubmitting && <Spinner data-icon="inline-start" />}
            {t("sheet.save")}
          </Button>
        </div>
      </SheetFooter>
    </form>
  );
}
