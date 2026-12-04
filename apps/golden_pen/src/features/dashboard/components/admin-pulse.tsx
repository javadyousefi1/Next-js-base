"use client";

import { useAdminPulse } from "../hooks/use-admin-pulse";
import { StatCard } from "./stat-card";

/** The useful part: live counts of users, pending identity requests and unused invite links. */
export function AdminPulse() {
  const pulse = useAdminPulse();

  if (!pulse.visible) return null;

  return (
    <>
      {pulse.cards.map((card) => (
        <StatCard
          key={card.id}
          kind={card.kind}
          label={card.label}
          value={card.value}
          isError={card.isError}
          onRetry={card.retry}
          href={card.href}
        />
      ))}
    </>
  );
}
