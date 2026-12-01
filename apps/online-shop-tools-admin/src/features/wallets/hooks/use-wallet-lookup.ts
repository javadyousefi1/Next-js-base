"use client";

import { parseAsString, useQueryState } from "nuqs";
import { useState, type FormEvent } from "react";

/** `?userId=` holds the looked-up user; a local draft lets typing happen before the search runs. */
export function useWalletLookup() {
  const [userId, setUserId] = useQueryState("userId", parseAsString.withDefault(""));
  const [draft, setDraft] = useState(userId);

  const submit = (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    void setUserId(draft.trim() || null);
  };

  return { userId, draft, setDraft, onSubmit: submit };
}
