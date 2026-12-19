"use client";

import { useEffect, useState } from "react";
import { formatClock } from "@/lib/bracket/format";
import { cx } from "@/lib/cx";

export function LiveClock({
  elapsedMs,
  running,
  className,
}: {
  elapsedMs: number;
  running: boolean;
  className?: string;
}) {
  const [clock, setClock] = useState({ elapsedMs, extra: 0 });
  if (clock.elapsedMs !== elapsedMs) {
    setClock({ elapsedMs, extra: 0 });
  }

  useEffect(() => {
    if (!running) return;
    const started = Date.now();
    const timer = setInterval(() => {
      setClock({ elapsedMs, extra: Date.now() - started });
    }, 250);
    return () => clearInterval(timer);
  }, [running, elapsedMs]);

  const extra = running && clock.elapsedMs === elapsedMs ? clock.extra : 0;
  return <span className={cx("tabular font-display", className)}>{formatClock(elapsedMs + extra)}</span>;
}
