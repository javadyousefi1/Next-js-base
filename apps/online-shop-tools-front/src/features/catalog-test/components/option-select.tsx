"use client";

import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@repo/ui/components/select";
import { cn } from "@repo/ui/lib/utils";

type OptionSelectProps<T extends string> = {
  id: string;
  label: string;
  placeholder?: string;
  /** `swatch`: a color dot before the label (a hex, or null for multicolor). */
  options: { value: T; label: string; swatch?: string | null }[];
  value: T | null;
  onChange: (value: T) => void;
  error?: string;
};

/** One labelled select of the test form, with its error under it. */
export function OptionSelect<T extends string>({
  id,
  label,
  placeholder,
  options,
  value,
  onChange,
  error,
}: OptionSelectProps<T>) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel htmlFor={id}>{label}</FieldLabel>
      <Select
        items={options}
        value={value}
        onValueChange={(next) => next && onChange(next)}
        disabled={options.length === 0}
      >
        <SelectTrigger id={id} className="w-full" aria-invalid={error ? true : undefined}>
          <SelectValue placeholder={placeholder} />
        </SelectTrigger>
        <SelectContent>
          {options.map((option) => (
            <SelectItem key={option.value} value={option.value}>
              {option.swatch !== undefined && (
                <span
                  aria-hidden
                  className={cn(
                    "size-3.5 shrink-0 rounded-full border",
                    option.swatch === null &&
                      "bg-[conic-gradient(red,orange,yellow,green,blue,purple,red)]",
                  )}
                  style={option.swatch ? { backgroundColor: option.swatch } : undefined}
                />
              )}
              {option.label}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
