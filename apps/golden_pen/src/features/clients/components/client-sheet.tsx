"use client";

import { Sheet, SheetContent, SheetDescription, SheetTitle } from "@repo/ui/components/sheet";
import { useTranslations } from "next-intl";

import type { useClientActions } from "../hooks/use-client-actions";
import type { useClientSheet } from "../hooks/use-client-sheet";
import { ClientSheetBody } from "./client-sheet-body";

type ClientSheetProps = {
  sheet: ReturnType<typeof useClientSheet>;
  actions: ReturnType<typeof useClientActions>;
};

/** «جزئیات موکل»: the 440px details sheet of one row, with the edit form (it brings its own close button). */
export function ClientSheet({ sheet, actions }: ClientSheetProps) {
  const t = useTranslations("Clients");

  return (
    <Sheet open={sheet.isOpen} onOpenChange={sheet.setOpen}>
      <SheetContent
        side="right"
        showCloseButton={false}
        className="gap-0 bg-background data-[side=right]:w-full data-[side=right]:sm:max-w-110"
      >
        <SheetTitle className="sr-only">{t("sheet.title")}</SheetTitle>
        <SheetDescription className="sr-only">{t("sheet.description")}</SheetDescription>
        <ClientSheetBody clientId={sheet.clientId} actions={actions} onClose={sheet.close} />
      </SheetContent>
    </Sheet>
  );
}
