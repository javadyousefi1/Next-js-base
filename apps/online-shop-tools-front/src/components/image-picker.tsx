"use client";

import { Field, FieldError, FieldLabel } from "@repo/ui/components/field";
import { Skeleton } from "@repo/ui/components/skeleton";
import { cn } from "@repo/ui/lib/utils";
import { CheckIcon } from "lucide-react";
import Image from "next/image";

type ImagePickerProps = {
  id: string;
  label: string;
  /** The thumbnails' shape. */
  aspect: "portrait" | "landscape";
  isLoading: boolean;
  emptyText: string;
  options: { value: string; label: string; imageUrl: string }[];
  value: string | null;
  onChange: (value: string) => void;
  error?: string;
};

/** One choice made by clicking a picture (a radio group of thumbnails): the test and base-photo forms. */
export function ImagePicker({
  id,
  label,
  aspect,
  isLoading,
  emptyText,
  options,
  value,
  onChange,
  error,
}: ImagePickerProps) {
  return (
    <Field data-invalid={error ? true : undefined}>
      <FieldLabel id={`${id}-label`}>{label}</FieldLabel>
      {isLoading && <Skeleton className="h-28 rounded-lg" />}
      {!isLoading && options.length === 0 && (
        <p className="text-sm text-muted-foreground">{emptyText}</p>
      )}
      <div
        role="radiogroup"
        aria-labelledby={`${id}-label`}
        className={cn(
          "grid max-h-80 gap-2 overflow-y-auto p-1",
          aspect === "portrait"
            ? "grid-cols-4 sm:grid-cols-6 lg:grid-cols-8"
            : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4",
        )}
      >
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            role="radio"
            aria-checked={option.value === value}
            onClick={() => onChange(option.value)}
            className={cn(
              "relative flex flex-col gap-1 rounded-lg border p-1 text-start transition-colors hover:bg-muted",
              option.value === value && "border-primary ring-2 ring-primary",
            )}
          >
            <Image
              src={option.imageUrl}
              alt={option.label}
              width={aspect === "portrait" ? 160 : 240}
              height={aspect === "portrait" ? 213 : 160}
              unoptimized
              className={cn(
                "w-full rounded-md bg-white object-contain",
                aspect === "portrait" ? "aspect-3/4" : "aspect-3/2",
              )}
            />
            <span className="truncate text-xs text-muted-foreground">{option.label}</span>
            {option.value === value && (
              <CheckIcon className="absolute end-2 top-2 size-5 rounded-full bg-primary p-0.5 text-primary-foreground" />
            )}
          </button>
        ))}
      </div>
      {error && <FieldError>{error}</FieldError>}
    </Field>
  );
}
