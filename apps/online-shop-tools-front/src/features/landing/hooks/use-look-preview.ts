"use client";

import { useState } from "react";

export function useLookPreview() {
  const [look, setLook] = useState<"olive" | "cream">("olive");
  const [position, setPosition] = useState(52);

  return { look, setLook, position, setPosition };
}
