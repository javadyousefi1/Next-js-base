"use client";

import { useDebouncedInput } from "@repo/hooks/use-debounced-input";
import { useDataTable } from "@repo/table/data-table-context";
import { InputGroup, InputGroupAddon, InputGroupInput } from "@repo/ui/components/input-group";
import { cn } from "@repo/ui/lib/utils";
import { SearchIcon } from "lucide-react";

import { DataTableActiveFilters } from "./data-table-active-filters";
import { DataTableFilters } from "./data-table-filters";
import type { DataTableVariant } from "./data-table-layout";

type DataTableToolbarProps = {
  /** `false` for an API without text search: no search box. */
  search?: boolean;
  variant?: DataTableVariant;
};

/** Search box + the Filters drawer button at the end, and the active filters as badges below. */
export function DataTableToolbar({
  search: showSearch = true,
  variant = "default",
}: DataTableToolbarProps) {
  const { table, searchPlaceholder } = useDataTable();
  const search = useDebouncedInput(table.state.q, table.setSearch);
  const roomy = variant === "roomy";

  return (
    <div className="flex flex-col gap-3">
      <div className="flex flex-wrap items-center gap-2">
        {showSearch ? (
          <InputGroup
            className={cn("w-full", roomy ? "h-9 flex-1 basis-70 sm:max-w-130" : "sm:max-w-xs")}
          >
            <InputGroupInput
              type="search"
              value={search.value}
              placeholder={searchPlaceholder}
              aria-label={searchPlaceholder}
              onChange={(event) => search.onChange(event.target.value)}
              onBlur={search.onBlur}
            />
            <InputGroupAddon>
              <SearchIcon />
            </InputGroupAddon>
          </InputGroup>
        ) : null}

        <DataTableFilters variant={variant} />
      </div>
      <DataTableActiveFilters variant={variant} />
    </div>
  );
}
