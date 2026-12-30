"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { cx } from "@/lib/cx";

export function Subnav({ id, express = false }: { id: string; express?: boolean }) {
  const path = usePathname();
  const items = express
    ? [
        { href: `/torneos/${id}`, label: "Control" },
        { href: `/torneos/${id}/bracket`, label: "Cuadro" },
        { href: `/torneos/${id}/pantalla`, label: "Pantalla" },
        { href: `/torneos/${id}/jugadores`, label: "Lista" },
      ]
    : [
        { href: `/torneos/${id}`, label: "Tablero" },
        { href: `/torneos/${id}/bracket`, label: "Cuadro" },
        { href: `/torneos/${id}/pantalla`, label: "Pantalla" },
        { href: `/torneos/${id}/jugadores`, label: "Jugadores" },
        { href: `/torneos/${id}/datos`, label: "Datos" },
      ];
  return (
    <nav className="flex rounded-full border border-line bg-card p-1" aria-label="Secciones del torneo">
      {items.map((item) => {
        const active = item.href === `/torneos/${id}` ? path === item.href : path.startsWith(item.href);
        return (
          <Link
            key={item.href}
            href={item.href}
            className={cx(
              "rounded-full px-4 py-2 text-sm font-semibold",
              active ? "bg-felt text-white" : "text-ink hover:bg-ink/5",
            )}
            aria-current={active ? "page" : undefined}
          >
            {item.label}
          </Link>
        );
      })}
    </nav>
  );
}
