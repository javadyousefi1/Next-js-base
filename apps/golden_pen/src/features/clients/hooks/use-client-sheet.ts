"use client";

import { useState } from "react";

/**
 * Which client the details sheet shows. The id stays after closing so the sheet keeps its content
 * during the closing animation.
 */
export function useClientSheet() {
  const [clientId, setClientId] = useState<string | null>(null);
  const [isOpen, setIsOpen] = useState(false);

  return {
    clientId,
    isOpen,
    open: (id: string) => {
      setClientId(id);
      setIsOpen(true);
    },
    close: () => setIsOpen(false),
    setOpen: setIsOpen,
  };
}
