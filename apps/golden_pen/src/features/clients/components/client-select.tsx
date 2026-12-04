"use client";

import { Field, FieldLabel } from "@repo/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { useId } from "react";

type ClientSelectProps = {
  label: string;
  placeholder?: string;
  items: { value: string; label: string }[];
  /** `""` = nothing chosen. */
  value: string;
  onChange: (value: string | null) => void;
};

/** A labelled single-choice select of the client sheet (type, how they came). */
export function ClientSelect({ label, placeholder, items, value, onChange }: ClientSelectProps) {
  const id = useId();

  return (
    <Field className="min-w-0">
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select items={items} value={value === "" ? null : value} onValueChange={onChange}>
        <SelectTrigger id={id} className="w-full data-[size=default]:h-9" aria-label={label}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {items.map((item) => (
            <SelectItem key={item.value} value={item.value}>
              {item.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </Field>
  );
}
