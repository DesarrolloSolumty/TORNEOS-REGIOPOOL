export type RaceFields = {
  raceTo: number;
  losersRaceTo?: number | null;
  finalRaceTo?: number | null;
  format?: string | null;
  raceToGroups?: number | null;
  raceToKnockout?: number | null;
};

export function raceToForMatch(tournament: RaceFields, side: string): number {
  if (side === "group") return tournament.raceToGroups ?? tournament.raceTo;
  if (side === "knockout") return tournament.raceToKnockout ?? tournament.raceTo;
  if (side === "final") return tournament.finalRaceTo ?? tournament.raceTo;
  if (side === "losers") return tournament.losersRaceTo ?? tournament.raceTo;
  if (side === "grand" || side === "reset") return tournament.finalRaceTo ?? tournament.raceTo;
  return tournament.raceTo;
}

export const matchRaceTo = raceToForMatch;

export function raceLabel(tournament: RaceFields): string {
  if (tournament.format === "single_elimination") {
    const race = tournament.raceTo;
    const finalRace = tournament.finalRaceTo ?? race;
    return race === finalRace ? `Carrera a ${race}` : `Carrera a ${race} · Final a ${finalRace}`;
  }
  if (tournament.format === "groups_knockout") {
    const groups = tournament.raceToGroups ?? tournament.raceTo;
    const knockout = tournament.raceToKnockout ?? tournament.raceTo;
    const finalRace = tournament.finalRaceTo ?? tournament.raceTo;
    if (groups === knockout && groups === finalRace) return `Carrera a ${groups}`;
    const parts = [`Grupos a ${groups}`];
    if (knockout !== groups) parts.push(`Eliminación a ${knockout}`);
    if (finalRace !== groups) parts.push(`Final a ${finalRace}`);
    return parts.join(" · ");
  }
  const winners = tournament.raceTo;
  const losers = tournament.losersRaceTo ?? tournament.raceTo;
  const finalRace = tournament.finalRaceTo ?? tournament.raceTo;
  if (winners === losers && winners === finalRace) return `Carrera a ${winners}`;
  const parts = [`Ganadores a ${winners}`];
  if (losers !== winners) parts.push(`Perdedores a ${losers}`);
  if (finalRace !== winners) parts.push(`Final a ${finalRace}`);
  return parts.join(" · ");
}

export function winnerSide(left: number, right: number, raceTo: number): 0 | 1 | null {
  if (left >= raceTo && left > right) return 0;
  if (right >= raceTo && right > left) return 1;
  return null;
}

export function parseOptionalRace(raw: string, fallbackLabel: string): number | null {
  if (!raw.trim()) return null;
  const value = Number(raw);
  if (!Number.isInteger(value) || value < 1 || value > 99) {
    throw new Error(`${fallbackLabel} tiene que ser de 1 a 99.`);
  }
  return value;
}
