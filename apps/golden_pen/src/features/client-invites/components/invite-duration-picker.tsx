"use client";

import { toPersianDigits } from "@repo/jalali";
import { ToggleGroup, ToggleGroupItem } from "@repo/ui/components/toggle-group";
import { useTranslations } from "next-intl";

import { INVITE_DURATIONS } from "../schemas/invite.schema";

type InviteDurationPickerProps = {
  days: number;
  onChange: (days: number) => void;
  labelledBy: string;
};

/** The validity as a segmented control (1 / 3 / 7 / 30 days); exactly one stays selected. */
export function InviteDurationPicker({ days, onChange, labelledBy }: InviteDurationPickerProps) {
  const t = useTranslations("ClientInvites.form");

  return (
    <ToggleGroup
      value={[String(days)]}
      onValueChange={(value) => value[0] && onChange(Number(value[0]))}
      spacing={0}
      size="lg"
      aria-labelledby={labelledBy}
      className="grid w-full grid-cols-4 overflow-hidden rounded-lg border border-input"
    >
      {INVITE_DURATIONS.map((value) => (
        <ToggleGroupItem
          key={value}
          value={String(value)}
          className="rounded-none border-e border-border text-muted-foreground last:border-e-0 aria-pressed:text-foreground"
        >
          {t("duration", { days: toPersianDigits(value) })}
        </ToggleGroupItem>
      ))}
    </ToggleGroup>
  );
}
