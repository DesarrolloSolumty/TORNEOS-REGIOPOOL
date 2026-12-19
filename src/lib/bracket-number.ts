export function checkBracketNumber(value: number, size: number, used: Iterable<number>, except?: number | null): string | null {
  if (!Number.isInteger(value) || value < 1 || value > size) return `El número tiene que ser del 1 al ${size}.`;
  for (const taken of used) {
    if (taken === value && taken !== except) return `El número ${value} ya está ocupado.`;
  }
  return null;
}

export function playersMissingNumber(players: { name: string; bracketNumber: number | null }[]): string[] {
  return players.filter((player) => player.bracketNumber == null).map((player) => player.name);
}
