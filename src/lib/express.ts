export function parseExpressNames(text: string, size: number): string[] {
  const lines = text.replace(/\r/g, "").split("\n");
  if (lines.length > size && lines.slice(size).some((line) => line.trim())) {
    throw new Error(`La lista tiene más de ${size} nombres.`);
  }
  return Array.from({ length: size }, (_, index) => (lines[index] ?? "").trim());
}

export function inferExpressWinner(
  score0: number,
  score1: number,
  raceTo: number,
  players: [string, string],
): string {
  if (!Number.isInteger(score0) || !Number.isInteger(score1) || score0 < 0 || score1 < 0) {
    throw new Error("El marcador tiene que ser un entero.");
  }
  const left = score0 >= raceTo;
  const right = score1 >= raceTo;
  if (left && right) throw new Error("Solo uno puede llegar a la carrera.");
  if (!left && !right) throw new Error("Nadie llegó a la carrera. Si no se jugó, usa WO.");
  if (left && score0 <= score1) throw new Error("Quien llegó a la carrera tiene que ir arriba en el marcador.");
  if (right && score1 <= score0) throw new Error("Quien llegó a la carrera tiene que ir arriba en el marcador.");
  return left ? players[0] : players[1];
}

export function expressHidesPublicLinks(mode: string | null | undefined): boolean {
  return mode === "express";
}
