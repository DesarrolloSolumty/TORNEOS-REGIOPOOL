"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef } from "react";

export function LiveRefresh({ tournamentId, revision }: { tournamentId: string; revision: number }) {
  const router = useRouter();
  const current = useRef(revision);

  useEffect(() => {
    current.current = revision;
  }, [revision]);

  useEffect(() => {
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/torneos/${tournamentId}/revision`, { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { revision: number };
        if (body.revision !== current.current) {
          current.current = body.revision;
          router.refresh();
        }
      } catch {
        // La tele reintenta en el siguiente ciclo.
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [router, tournamentId]);

  return null;
}
