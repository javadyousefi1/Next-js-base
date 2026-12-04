"use client";

import { useDirection } from "@repo/ui/components/direction";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@repo/ui/components/sheet";
import { useTranslations } from "next-intl";

import type { useClientActions } from "../hooks/use-client-actions";
import type { useClientSheet } from "../hooks/use-client-sheet";
import { ClientSheetBody } from "./client-sheet-body";

type ClientSheetProps = {
  sheet: ReturnType<typeof useClientSheet>;
  actions: ReturnType<typeof useClientActions>;
};

/** «جزئیات موکل»: the details side sheet of one row (same side as the filters drawer), with the edit form. */
export function ClientSheet({ sheet, actions }: ClientSheetProps) {
  const t = useTranslations("Clients");
  const tDataTable = useTranslations("DataTable");
  const direction = useDirection();

  return (
    <Sheet open={sheet.isOpen} onOpenChange={sheet.setOpen}>
      <SheetContent
        side={direction === "rtl" ? "left" : "right"}
        closeLabel={tDataTable("close")}
        className="data-[side=left]:sm:max-w-md data-[side=right]:sm:max-w-md"
      >
        <SheetHeader>
          <SheetTitle>{t("sheet.title")}</SheetTitle>
          <SheetDescription>{t("sheet.description")}</SheetDescription>
        </SheetHeader>
        <ClientSheetBody clientId={sheet.clientId} actions={actions} onClose={sheet.close} />
      </SheetContent>
    </Sheet>
  );
}
