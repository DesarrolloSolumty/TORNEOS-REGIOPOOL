import type { BracketDefinition, BracketState, StandingRow } from "./types";
import { BYE } from "./types";

export function loserOf(match: { players: [string | null, string | null]; winnerId: string | null }): string | null {
  if (!match.winnerId) return null;
  if (match.players[0] === match.winnerId) return match.players[1];
  if (match.players[1] === match.winnerId) return match.players[0];
  return null;
}

export function standings(def: BracketDefinition, state: BracketState, playerIds: string[]): StandingRow[] {
  const placed = new Map<string, StandingRow>();

  for (const round of def.losersRounds) {
    for (const id of round.matchIds) {
      const node = def.byId[id];
      const match = state.matches[id];
      if (!node?.eliminatesToPlace || match?.status !== "complete") continue;
      const loser = loserOf(match);
      if (!loser || loser === BYE) continue;
      placed.set(loser, {
        playerId: loser,
        from: node.eliminatesToPlace.from,
        to: node.eliminatesToPlace.to,
        kind: "eliminated",
      });
    }
  }

  const grand = state.matches[def.grandFinalId];
  const reset = state.matches[def.resetFinalId];
  const useReset = state.resetTriggered && reset?.status === "complete";
  const decided = useReset ? reset : !state.resetTriggered && grand?.status === "complete" ? grand : null;

  if (decided?.winnerId) {
    const loser = loserOf(decided);
    if (decided.winnerId !== BYE) {
      placed.set(decided.winnerId, { playerId: decided.winnerId, from: 1, to: 1, kind: "champion" });
    }
    if (loser && loser !== BYE) {
      placed.set(loser, { playerId: loser, from: 2, to: 2, kind: "finalist" });
    }
  }

  return playerIds.map((playerId) => {
    return (
      placed.get(playerId) ?? {
        playerId,
        from: 0,
        to: 0,
        kind: "active" as const,
      }
    );
  });
}

export function isComplete(state: BracketState): boolean {
  return state.championId != null;
}
