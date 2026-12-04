/**
 * Sizes shared by every state of a table so the parts line up: real rows and skeleton rows have
 * the same height, and the empty / error block has one fixed height. A loaded table takes exactly
 * the height of its rows (no reserved empty space).
 */

/**
 * `default` is the compact table of the back-office pages; `roomy` is the clients design (44px
 * header on a soft background, 56px rows, rounded frame, search row and footer to match).
 */
export type DataTableVariant = "default" | "roomy";

/** Tailwind classes per part, for the real table, its skeleton and its server placeholder alike. */
export const TABLE_LAYOUT: Record<
  DataTableVariant,
  { frame: string; headerRow: string; bodyRow: string; head: string; cell: string }
> = {
  default: {
    frame: "rounded-lg",
    headerRow: "h-10",
    bodyRow: "h-12",
    head: "",
    cell: "max-w-xs truncate",
  },
  roomy: {
    frame: "rounded-xl",
    headerRow: "h-11 bg-muted/35 hover:bg-muted/35",
    bodyRow: "h-14",
    head: "h-11 px-3 font-medium text-muted-foreground first:ps-4 last:w-18 last:pe-4 last:text-end",
    cell: "max-w-xs truncate px-3 first:ps-4 last:w-18 last:pe-4",
  },
};

/** Height of the empty / no-results / error block inside the table. */
export const STATE_HEIGHT_CLASS = "h-72";
