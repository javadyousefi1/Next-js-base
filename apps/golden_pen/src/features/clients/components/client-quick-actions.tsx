"use client";

import { cn } from "@repo/ui/lib/utils";
import { CalendarIcon, FolderPlusIcon, PhoneIcon, type LucideIcon } from "lucide-react";
import { useTranslations } from "next-intl";

const ACTION =
  "flex flex-col items-center gap-1 rounded-[10px] border bg-card px-1 py-2.5 text-[13px] underline";

/** «تماس» is a real `tel:` link; the other two have no API yet: they look the same but say «به‌زودی». */
const SOON: { key: "newCase" | "session"; icon: LucideIcon }[] = [
  { key: "newCase", icon: FolderPlusIcon },
  { key: "session", icon: CalendarIcon },
];

/** The three quick actions under the sheet header. */
export function ClientQuickActions({ phoneNumber }: { phoneNumber: string }) {
  const t = useTranslations("Clients.sheet");

  return (
    <div className="grid grid-cols-3 gap-2">
      <a href={`tel:${phoneNumber}`} className={ACTION}>
        <PhoneIcon className="size-4" aria-hidden />
        {t("call")}
      </a>
      {SOON.map(({ key, icon: Icon }) => (
        <span
          key={key}
          role="link"
          aria-disabled="true"
          title={t("soon")}
          className={cn(ACTION, "cursor-not-allowed")}
        >
          <Icon className="size-4" aria-hidden />
          {t(key)}
        </span>
      ))}
    </div>
  );
}
