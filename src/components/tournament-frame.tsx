"use client";

import { usePathname } from "next/navigation";
import { Subnav } from "@/components/subnav";

export function TournamentFrame({
  id,
  name,
  modality,
  express = false,
  children,
}: {
  id: string;
  name: string;
  modality: string;
  express?: boolean;
  children: React.ReactNode;
}) {
  const path = usePathname();
  if (path.includes("/pantalla") || path.includes("/vivo")) return <>{children}</>;

  return (
    <>
      <div className="border-b border-line bg-card/70">
        <div className="flex flex-wrap items-center justify-between gap-3 px-5 py-3 xl:px-8">
          <div className="min-w-0">
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">{modality}</p>
            <p className="truncate font-display text-2xl font-semibold">{name}</p>
          </div>
          <Subnav id={id} express={express} />
        </div>
      </div>
      <div className="px-5 py-4 xl:px-8">{children}</div>
    </>
  );
}
