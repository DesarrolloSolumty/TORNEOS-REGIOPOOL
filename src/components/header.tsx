"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ThemeToggle } from "@/components/theme-toggle";

export function Wordmark() {
  return (
    <span className="inline-flex flex-col leading-none">
      <span className="font-display text-[1.35rem] font-semibold tracking-tight">
        <span className="text-ink">Regio</span> <span className="text-felt">Pool</span>
      </span>
      <span className="mt-1 text-[11px] font-semibold uppercase tracking-[0.2em] text-muted">Torneos</span>
    </span>
  );
}

export function Header() {
  const path = usePathname();
  if (path.includes("/pantalla") || path.includes("/vivo") || path.startsWith("/marcador")) return null;

  return (
    <header className="sticky top-0 z-40 border-b border-line/80 bg-cloth/90 backdrop-blur">
      <div className="flex h-16 items-center justify-between gap-4 px-5 xl:px-8">
        <Link href="/" className="rounded-lg">
          <Wordmark />
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
