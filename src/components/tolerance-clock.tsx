"use client";

import { useEffect, useState } from "react";
import { playHasStarted, toleranceRemainingMs } from "@/lib/tolerance";

export function ToleranceClock({
  tableAssignedAt,
  minutes,
  score0,
  score1,
  live,
}: {
  tableAssignedAt: string | null;
  minutes: number;
  score0: number | null;
  score1: number | null;
  live: boolean;
}) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    if (!live || playHasStarted(score0, score1) || !tableAssignedAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [live, score0, score1, tableAssignedAt]);

  if (!live || playHasStarted(score0, score1)) return null;
  const remaining = toleranceRemainingMs(tableAssignedAt, minutes, now);
  if (remaining == null) return null;
  const expired = remaining <= 0;
  const total = Math.ceil(remaining / 1000);
  const mins = Math.floor(total / 60);
  const secs = String(total % 60).padStart(2, "0");
  return (
    <p className={`mt-1 text-xs font-semibold ${expired ? "text-danger" : "text-gold"}`}>
      {expired ? "Tolerancia agotada" : `Esperando jugadores ${mins}:${secs}`}
    </p>
  );
}
