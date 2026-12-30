import { BYE } from "../bracket/types";
import { seedPositions } from "../bracket/generate";
import type { GroupMatch } from "../groups/engine";

export function isSingleSize(value: number): value is 8 | 16 | 32 {
  return value === 8 || value === 16 || value === 32;
}

function roundName(players: number): string {
  if (players === 2) return "Final";
  if (players === 4) return "Semifinales";
  if (players === 8) return "Cuartos";
  if (players === 16) return "Octavos";
  return "Dieciseisavos";
}

function blank(partial: Omit<GroupMatch, "slot0" | "slot1" | "score0" | "score1" | "winnerId" | "auto" | "status">): GroupMatch {
  return {
    ...partial,
    slot0: null,
    slot1: null,
    score0: null,
    score1: null,
    winnerId: null,
    auto: false,
    status: "pending",
  };
}

export function buildSingleElimination(size: number): GroupMatch[] {
  if (!isSingleSize(size)) throw new Error("La eliminación directa es de 8, 16 o 32.");
  const matches: GroupMatch[] = [];
  let roundPlayers: number = size;
  let round = 1;
  let previous: string[] = [];
  while (roundPlayers >= 2) {
    const count = roundPlayers / 2;
    const keys: string[] = [];
    for (let index = 0; index < count; index += 1) {
      const key = roundPlayers === 2 ? "K-F" : `K-R${round}-${index + 1}`;
      keys.push(key);
      matches.push(
        blank({
          key,
          groupCode: null,
          bracket: "knockout",
          side: roundPlayers === 2 ? "final" : "knockout",
          roundIndex: round,
          matchIndex: index,
          label: roundPlayers === 2 ? "Final" : `${roundName(roundPlayers)} ${index + 1}`,
          columnLabel: roundName(roundPlayers),
          slot0Label: round === 1 ? "Por definir" : "Ganador",
          slot1Label: round === 1 ? "Por definir" : "Ganador",
          winnerTo: null,
          loserTo: null,
        }),
      );
    }
    for (let index = 0; index < previous.length; index += 1) {
      const prev = matches.find((match) => match.key === previous[index]);
      const next = matches.find((match) => match.key === keys[Math.floor(index / 2)]);
      if (prev && next) prev.winnerTo = { key: next.key, slot: (index % 2) as 0 | 1 };
    }
    previous = keys;
    roundPlayers = count;
    round += 1;
  }
  return matches;
}

function refresh(match: GroupMatch) {
  if (match.winnerId) {
    match.status = "done";
    return;
  }
  match.status = match.slot0 && match.slot1 ? "ready" : "pending";
}

function place(matches: GroupMatch[], dest: { key: string; slot: 0 | 1 } | null, player: string | null) {
  if (!dest || !player) return;
  const match = matches.find((item) => item.key === dest.key);
  if (!match) return;
  if (dest.slot === 0) match.slot0 = player;
  else match.slot1 = player;
  refresh(match);
}

function finish(matches: GroupMatch[], match: GroupMatch, winner: string, auto: boolean, scores: [number | null, number | null]) {
  match.winnerId = winner;
  match.auto = auto;
  match.score0 = scores[0];
  match.score1 = scores[1];
  match.status = "done";
  place(matches, match.winnerTo, winner);
}

export function resolveSingleByes(matches: GroupMatch[]) {
  for (let guard = 0; guard < matches.length * 2; guard += 1) {
    let changed = false;
    for (const match of matches) {
      if (match.status === "done" || !match.slot0 || !match.slot1) continue;
      if (match.slot0 !== BYE && match.slot1 !== BYE) continue;
      const winner = match.slot0 !== BYE ? match.slot0 : match.slot1 !== BYE ? match.slot1 : BYE;
      finish(matches, match, winner, true, [null, null]);
      changed = true;
    }
    if (!changed) return;
  }
  throw new Error("Los pases no terminaron de resolverse.");
}

export function seatSingle(matches: GroupMatch[], size: number, players: { id: string; bracketNumber: number | null }[]) {
  const byNumber = new Map(players.filter((player) => player.bracketNumber != null).map((player) => [player.bracketNumber as number, player.id]));
  const order = seedPositions(size);
  const first = matches.filter((match) => match.roundIndex === 1);
  first.forEach((match, index) => {
    const left = order[index * 2] ?? 0;
    const right = order[index * 2 + 1] ?? 0;
    match.slot0 = byNumber.get(left) ?? BYE;
    match.slot1 = byNumber.get(right) ?? BYE;
    match.slot0Label = `Número ${left}`;
    match.slot1Label = `Número ${right}`;
    refresh(match);
  });
  resolveSingleByes(matches);
}

export function recordSingleResult(matches: GroupMatch[], key: string, winnerId: string, scores: [number, number]) {
  const match = matches.find((item) => item.key === key);
  if (!match) throw new Error("No está el partido.");
  if (match.status === "done") throw new Error("Ese partido ya tiene resultado.");
  if (!match.slot0 || !match.slot1) throw new Error("Aún faltan jugadores en este partido.");
  if (match.slot0 !== winnerId && match.slot1 !== winnerId) throw new Error("El ganador no está en el partido.");
  finish(matches, match, winnerId, false, scores);
  resolveSingleByes(matches);
}

export function replaySingle(
  size: number,
  players: { id: string; bracketNumber: number | null }[],
  results: { key: string; winnerId: string; scores: [number, number] }[],
): GroupMatch[] {
  const matches = buildSingleElimination(size);
  seatSingle(matches, size, players);
  const pending = [...results];
  while (pending.length) {
    const index = pending.findIndex((result) => {
      const match = matches.find((item) => item.key === result.key);
      return Boolean(match && match.status === "ready" && match.slot0 && match.slot1 && (match.slot0 === result.winnerId || match.slot1 === result.winnerId));
    });
    if (index < 0) throw new Error("Un resultado ya no cuadra con el cuadro.");
    const [result] = pending.splice(index, 1);
    if (!result) break;
    recordSingleResult(matches, result.key, result.winnerId, result.scores);
  }
  return matches;
}

export function singleChampion(matches: GroupMatch[]): string | null {
  const final = matches.find((match) => match.key === "K-F");
  if (!final?.winnerId || final.winnerId === BYE) return null;
  return final.winnerId;
}
