export const MODALITIES = [
  { id: "bola8", label: "Bola 8" },
  { id: "bola9", label: "Bola 9" },
  { id: "bola10", label: "Bola 10" },
  { id: "carambola", label: "Carambola" },
] as const;

export type ModalityId = (typeof MODALITIES)[number]["id"];

export function modalityLabel(id: string): string {
  return MODALITIES.find((item) => item.id === id)?.label ?? id;
}

export function formatDate(iso: string): string {
  const [year, month, day] = iso.split("-").map(Number);
  if (!year || !month || !day) return iso;
  return new Intl.DateTimeFormat("es-MX", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(Date.UTC(year, month - 1, day)));
}

export function parseMoney(value: FormDataEntryValue | null): number | null {
  if (typeof value !== "string") return null;
  const cleaned = value.trim().replace(/[$,\s]/g, "");
  if (!cleaned) return null;
  if (!/^\d+$/.test(cleaned)) throw new Error("Escribe la cantidad en pesos, sin centavos.");
  const amount = Number(cleaned);
  if (amount > 10_000_000) throw new Error("Esa cantidad es demasiado grande.");
  return amount;
}
