"use client";

import { Avatar, AvatarFallback } from "@repo/ui/components/avatar";
import { Badge } from "@repo/ui/components/badge";
import { Button } from "@repo/ui/components/button";
import { SheetClose } from "@repo/ui/components/sheet";
import { Spinner } from "@repo/ui/components/spinner";
import { XIcon } from "lucide-react";
import { useTranslations } from "next-intl";

import { formatJalaliDate } from "@/lib/format-date";

import { clientInitial } from "../client-initial";
import type { useClientActions } from "../hooks/use-client-actions";
import { useClientEditForm } from "../hooks/use-client-edit-form";
import type { ClientDetail } from "../schemas/client.schema";
import { ClientEditFields } from "./client-edit-fields";
import { ClientQuickActions } from "./client-quick-actions";

type ClientEditFormProps = {
  client: ClientDetail;
  actions: ReturnType<typeof useClientActions>;
  onClose: () => void;
};

/** Header, quick actions, the editable fields, the remove / restore zone, and the sticky footer (close or discard, save). */
export function ClientEditForm({ client, actions, onClose }: ClientEditFormProps) {
  const t = useTranslations("Clients");
  const tDataTable = useTranslations("DataTable");
  const edit = useClientEditForm(client);
  const isPending = actions.pendingId === client.id;

  return (
    <form
      onSubmit={edit.onSubmit}
      noValidate
      className="flex min-h-0 flex-1 flex-col"
      data-testid="client-sheet"
    >
      <div className="flex items-start gap-3 border-b px-6 py-5">
        <Avatar className="size-11">
          <AvatarFallback className="bg-muted text-base font-bold">
            {clientInitial(client.displayName)}
          </AvatarFallback>
        </Avatar>
        <div className="flex min-w-0 flex-1 flex-col gap-1.5">
          <h2 className="text-lg leading-snug font-bold">{client.displayName}</h2>
          <div className="flex flex-wrap gap-1.5">
            <Badge variant="secondary" className="h-[22px] rounded-md px-2">
              {t(`types.${client.type}`)}
            </Badge>
            {client.isClientDeleted && <Badge variant="destructive">{t("sheet.removed")}</Badge>}
          </div>
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>
              {t("sheet.createdAt")}:{" "}
              <span className="text-foreground/85">{formatJalaliDate(client.createdAt)}</span>
            </span>
            <span>
              {t("sheet.id")}:{" "}
              <code dir="ltr" className="font-mono text-foreground/85">
                …{client.id.slice(-12)}
              </code>
            </span>
          </div>
        </div>
        <SheetClose
          render={
            <Button
              type="button"
              variant="ghost"
              size="icon-sm"
              className="text-muted-foreground"
              aria-label={tDataTable("close")}
            />
          }
        >
          <XIcon />
        </SheetClose>
      </div>

      <div className="flex flex-1 flex-col gap-6 overflow-y-auto px-6 py-5">
        <ClientQuickActions phoneNumber={client.phoneNumber} />
        <ClientEditFields edit={edit} />
        {edit.formError && (
          <p role="alert" className="text-sm text-destructive">
            {edit.formError}
          </p>
        )}
        <div className="flex items-center justify-between gap-3 rounded-[10px] border border-destructive/30 px-4 py-3.5">
          <div className="flex flex-col">
            <span className="font-semibold">
              {client.isClientDeleted ? t("actions.restore") : t("sheet.dangerTitle")}
            </span>
            <span className="text-[13px] text-muted-foreground">
              {client.isClientDeleted ? t("sheet.restoreHint") : t("sheet.dangerHint")}
            </span>
          </div>
          {client.isClientDeleted ? (
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => actions.restore(client)}
            >
              {isPending && <Spinner data-icon="inline-start" />}
              {t("sheet.restoreButton")}
            </Button>
          ) : (
            <Button
              type="button"
              disabled={isPending}
              className="bg-destructive/60 font-semibold text-white hover:bg-destructive/70"
              onClick={() => void actions.remove(client).then((removed) => removed && onClose())}
            >
              {t("sheet.removeButton")}
            </Button>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 border-t px-6 py-4">
        <span className="flex-1 text-xs text-muted-foreground">
          {edit.isDirty ? t("sheet.unsaved") : ""}
        </span>
        <Button
          type="button"
          variant="outline"
          size="lg"
          className="px-4"
          onClick={edit.isDirty ? edit.reset : onClose}
        >
          {edit.isDirty ? t("sheet.discard") : t("sheet.close")}
        </Button>
        <Button
          type="submit"
          size="lg"
          className="px-4 font-semibold"
          disabled={!edit.isDirty || edit.isSubmitting}
        >
          {edit.isSubmitting && <Spinner data-icon="inline-start" />}
          {t("sheet.save")}
        </Button>
      </div>
    </form>
  );
}
