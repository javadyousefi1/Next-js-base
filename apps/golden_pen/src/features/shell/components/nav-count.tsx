"use client";

import { useNavCount } from "../hooks/use-nav-count";

/** The small count at the end of an active sidebar sub-item. */
export function NavCount({ href }: { href: string }) {
  const count = useNavCount(href);

  return count === undefined ? null : (
    <span className="ms-auto text-xs text-muted-foreground tabular-nums">{count}</span>
  );
}
