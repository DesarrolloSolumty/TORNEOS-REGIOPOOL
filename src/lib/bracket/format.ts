import type { PlaceBand } from "./types";

export function formatClock(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000));
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor((total % 3600) / 60);
  const seconds = total % 60;
  const pad = (n: number) => n.toString().padStart(2, "0");
  if (hours > 0) return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
  return `${pad(minutes)}:${pad(seconds)}`;
}

export function ordinalEs(place: number): string {
  if (place === 1) return "1er";
  if (place === 2) return "2do";
  if (place === 3) return "3ro";
  if (place === 4) return "4to";
  if (place === 5) return "5to";
  if (place === 6) return "6to";
  if (place === 7) return "7mo";
  if (place === 8) return "8vo";
  if (place === 9) return "9no";
  if (place === 10) return "10mo";
  return `${place}vo`;
}

/** Etiqueta de lugar como en la hoja (3ro, 5to y 6to, 9 a 12…). */
export function formatPlace(from: number, to: number): string {
  if (from === to) return ordinalEs(from);
  if (from === 5 && to === 6) return "5to y 6to";
  if (from === 7 && to === 8) return "7mo y 8vo";
  if (from === 9 && to === 12) return "9, 10, 11 y 12vo";
  if (from === 13 && to === 16) return "13 a 16vo";
  return `${from}° a ${to}°`;
}

export function formatPlaceBand(band: PlaceBand): string {
  return formatPlace(band.from, band.to);
}

export function formatMxn(amount: number | null | undefined): string {
  if (amount == null) return "—";
  return new Intl.NumberFormat("es-MX", {
    style: "currency",
    currency: "MXN",
    maximumFractionDigits: 0,
  }).format(amount);
}

export function displayName(player: { name: string; nickname?: string | null }): string {
  const nick = player.nickname?.trim();
  return nick || player.name;
}
