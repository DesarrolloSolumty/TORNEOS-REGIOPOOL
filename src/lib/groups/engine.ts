import { BYE } from "../bracket/types";

export const GROUP_CODES = "ABCDEFGHIJKLMNOP".split("");

export type GroupMatch = {
  key: string;
  groupCode: string | null;
  bracket: "group" | "knockout";
  side: string;
  roundIndex: number;
  matchIndex: number;
  label: string;
  columnLabel: string;
  slot0: string | null;
  slot1: string | null;
  slot0Label: string;
  slot1Label: string;
  winnerTo: { key: string; slot: 0 | 1 } | null;
  loserTo: { key: string; slot: 0 | 1 } | null;
  score0: number | null;
  score1: number | null;
  winnerId: string | null;
  auto: boolean;
  status: "pending" | "ready" | "done";
};

export function groupOf(bracketNumber: number): { code: string; place: number; index: number } {
  const index = Math.floor((bracketNumber - 1) / 4);
  return { code: GROUP_CODES[index] ?? "?", place: ((bracketNumber - 1) % 4) + 1, index };
}

export function groupCount(size: number): number {
  return size / 4;
}

function blank(partial: Omit<GroupMatch, "slot0" | "slot1" | "score0" | "score1" | "winnerId" | "auto" | "status"> & Partial<GroupMatch>): GroupMatch {
  return {
    slot0: null,
    slot1: null,
    score0: null,
    score1: null,
    winnerId: null,
    auto: false,
    status: "pending",
    ...partial,
  };
}

function knockoutRoundName(players: number): string {
  if (players === 2) return "Final";
  if (players === 4) return "Semifinales";
  if (players === 8) return "Cuartos";
  if (players === 16) return "Octavos";
  return "Dieciseisavos";
}

export function buildGroupsKnockout(size: number): GroupMatch[] {
  const groups = groupCount(size);
  const matches: GroupMatch[] = [];
  const firstRound: { key: string; slot: 0 | 1; label: string }[] = [];

  for (let g = 0; g < groups; g += 1) {
    const code = GROUP_CODES[g] ?? "?";
    const base = g * 4;
    const m = (n: number) => `G-${code}-M${n}`;
    matches.push(
      blank({
        key: m(1),
        groupCode: code,
        bracket: "group",
        side: "group",
        roundIndex: 0,
        matchIndex: g * 2,
        label: `${code} · Apertura 1`,
        columnLabel: `Grupo ${code}`,
        slot0Label: `Lugar ${base + 1}`,
        slot1Label: `Lugar ${base + 2}`,
        winnerTo: { key: m(3), slot: 0 },
        loserTo: { key: m(4), slot: 0 },
      }),
      blank({
        key: m(2),
        groupCode: code,
        bracket: "group",
        side: "group",
        roundIndex: 0,
        matchIndex: g * 2 + 1,
        label: `${code} · Apertura 2`,
        columnLabel: `Grupo ${code}`,
        slot0Label: `Lugar ${base + 3}`,
        slot1Label: `Lugar ${base + 4}`,
        winnerTo: { key: m(3), slot: 1 },
        loserTo: { key: m(4), slot: 1 },
      }),
      blank({
        key: m(3),
        groupCode: code,
        bracket: "group",
        side: "group",
        roundIndex: 1,
        matchIndex: g,
        label: `${code} · Ganadores`,
        columnLabel: `Grupo ${code}`,
        slot0Label: "Ganador apertura 1",
        slot1Label: "Ganador apertura 2",
        winnerTo: null,
        loserTo: { key: m(5), slot: 0 },
      }),
      blank({
        key: m(4),
        groupCode: code,
        bracket: "group",
        side: "group",
        roundIndex: 1,
        matchIndex: groups + g,
        label: `${code} · Perdedores`,
        columnLabel: `Grupo ${code}`,
        slot0Label: "Perdedor apertura 1",
        slot1Label: "Perdedor apertura 2",
        winnerTo: { key: m(5), slot: 1 },
        loserTo: null,
      }),
      blank({
        key: m(5),
        groupCode: code,
        bracket: "group",
        side: "group",
        roundIndex: 2,
        matchIndex: g,
        label: `${code} · Decisivo`,
        columnLabel: `Grupo ${code}`,
        slot0Label: "Perdedor de ganadores",
        slot1Label: "Ganador de perdedores",
        winnerTo: null,
        loserTo: null,
      }),
    );
  }

  const qualifiers = groups * 2;
  let roundPlayers = qualifiers;
  let round = 1;
  let previousKeys: string[] = [];
  while (roundPlayers >= 2) {
    const count = roundPlayers / 2;
    const keys: string[] = [];
    for (let i = 0; i < count; i += 1) {
      const key = roundPlayers === 2 ? "K-F" : `K-R${round}-${i + 1}`;
      keys.push(key);
      const isFinal = roundPlayers === 2;
      matches.push(
        blank({
          key,
          groupCode: null,
          bracket: "knockout",
          side: isFinal ? "final" : "knockout",
          roundIndex: 10 + round,
          matchIndex: i,
          label: isFinal ? "Final" : `${knockoutRoundName(roundPlayers)} ${i + 1}`,
          columnLabel: knockoutRoundName(roundPlayers),
          slot0Label: "Por definir",
          slot1Label: "Por definir",
          winnerTo: null,
          loserTo: null,
        }),
      );
    }
    if (previousKeys.length) {
      for (let i = 0; i < previousKeys.length; i += 1) {
        const prev = matches.find((match) => match.key === previousKeys[i]);
        const next = matches.find((match) => match.key === keys[Math.floor(i / 2)]);
        if (prev && next) prev.winnerTo = { key: next.key, slot: (i % 2) as 0 | 1 };
      }
    } else {
      firstRound.push(...keys.flatMap((key) => [{ key, slot: 0 as const, label: "" }, { key, slot: 1 as const, label: "" }]));
    }
    previousKeys = keys;
    roundPlayers = count;
    round += 1;
  }

  const firstKeys = matches.filter((match) => match.bracket === "knockout" && match.roundIndex === 11).map((match) => match.key);
  const half = groups / 2;
  for (let pair = 0; pair < half; pair += 1) {
    const left = GROUP_CODES[pair * 2] ?? "?";
    const right = GROUP_CODES[pair * 2 + 1] ?? "?";
    const upper = matches.find((match) => match.key === firstKeys[pair]);
    const lower = matches.find((match) => match.key === firstKeys[half + pair]);
    if (upper) {
      upper.slot0Label = `1° Grupo ${left}`;
      upper.slot1Label = `2° Grupo ${right}`;
    }
    if (lower) {
      lower.slot0Label = `1° Grupo ${right}`;
      lower.slot1Label = `2° Grupo ${left}`;
    }
    const m3Left = matches.find((match) => match.key === `G-${left}-M3`);
    const m5Left = matches.find((match) => match.key === `G-${left}-M5`);
    const m3Right = matches.find((match) => match.key === `G-${right}-M3`);
    const m5Right = matches.find((match) => match.key === `G-${right}-M5`);
    if (m3Left && upper) m3Left.winnerTo = { key: upper.key, slot: 0 };
    if (m5Right && upper) m5Right.winnerTo = { key: upper.key, slot: 1 };
    if (m3Right && lower) m3Right.winnerTo = { key: lower.key, slot: 0 };
    if (m5Left && lower) m5Left.winnerTo = { key: lower.key, slot: 1 };
  }

  void firstRound;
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
  const loser = winner === match.slot0 ? match.slot1 : match.slot0;
  place(matches, match.winnerTo, winner);
  place(matches, match.loserTo, loser);
}

export function resolveAutos(matches: GroupMatch[]) {
  for (let guard = 0; guard < matches.length * 3; guard += 1) {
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
  throw new Error("Los pases de grupo no terminaron de resolverse.");
}

export function seatGroups(matches: GroupMatch[], players: { id: string; bracketNumber: number | null }[]) {
  const byNumber = new Map(players.filter((player) => player.bracketNumber != null).map((player) => [player.bracketNumber as number, player.id]));
  for (const match of matches) {
    if (match.key.endsWith("-M1") || match.key.endsWith("-M2")) {
      const groupIndex = GROUP_CODES.indexOf(match.groupCode ?? "");
      const base = groupIndex * 4;
      const first = match.key.endsWith("-M1") ? base + 1 : base + 3;
      match.slot0 = byNumber.get(first) ?? BYE;
      match.slot1 = byNumber.get(first + 1) ?? BYE;
      refresh(match);
    }
  }
  resolveAutos(matches);
}

export function recordGroupResult(matches: GroupMatch[], key: string, winnerId: string, scores: [number, number]) {
  const match = matches.find((item) => item.key === key);
  if (!match) throw new Error("No está el partido.");
  if (match.status === "done") throw new Error("Ese partido ya tiene resultado.");
  if (!match.slot0 || !match.slot1) throw new Error("Aún faltan jugadores en este partido.");
  if (match.slot0 !== winnerId && match.slot1 !== winnerId) throw new Error("El ganador no está en el partido.");
  finish(matches, match, winnerId, false, scores);
  resolveAutos(matches);
}

export function championOf(matches: GroupMatch[]): string | null {
  const final = matches.find((match) => match.key === "K-F");
  if (!final?.winnerId || final.winnerId === BYE) return null;
  return final.winnerId;
}

export function replayGroups(
  size: number,
  players: { id: string; bracketNumber: number | null }[],
  results: { key: string; winnerId: string; scores: [number, number] }[],
): GroupMatch[] {
  const matches = buildGroupsKnockout(size);
  seatGroups(matches, players);
  const pending = [...results];
  while (pending.length) {
    const index = pending.findIndex((result) => {
      const match = matches.find((item) => item.key === result.key);
      return Boolean(
        match &&
          match.status === "ready" &&
          match.slot0 &&
          match.slot1 &&
          (match.slot0 === result.winnerId || match.slot1 === result.winnerId),
      );
    });
    if (index < 0) throw new Error("Un resultado ya no cuadra con el cuadro.");
    const [result] = pending.splice(index, 1);
    if (!result) break;
    recordGroupResult(matches, result.key, result.winnerId, result.scores);
  }
  return matches;
}

export function groupStandings(
  size: number,
  matches: GroupMatch[],
  playerIds: string[],
): { playerId: string; from: number; to: number; kind: "champion" | "finalist" | "eliminated" | "active" }[] {
  const placed = new Map<string, { from: number; to: number; kind: "champion" | "finalist" | "eliminated" }>();
  const champion = championOf(matches);
  const final = matches.find((match) => match.key === "K-F");
  if (champion && final) {
    placed.set(champion, { from: 1, to: 1, kind: "champion" });
    const other = final.slot0 === champion ? final.slot1 : final.slot0;
    if (other && other !== BYE) placed.set(other, { from: 2, to: 2, kind: "finalist" });
  }

  const knockout = matches.filter((match) => match.bracket === "knockout" && match.key !== "K-F" && match.status === "done");
  const rounds = [...new Set(knockout.map((match) => match.roundIndex))].sort((a, b) => b - a);
  let nextPlace = 3;
  for (const roundIndex of rounds) {
    const losers = knockout
      .filter((match) => match.roundIndex === roundIndex)
      .map((match) => (match.winnerId === match.slot0 ? match.slot1 : match.slot0))
      .filter((id): id is string => typeof id === "string" && id !== BYE && !placed.has(id));
    const from = nextPlace;
    const to = nextPlace + Math.max(losers.length, 1) - 1;
    for (const id of losers) placed.set(id, { from, to: from + losers.length - 1, kind: "eliminated" });
    nextPlace = from + Math.max(losers.length, 1);
    void to;
  }

  const thirdFrom = size / 2 + 1;
  const fourthFrom = size - size / 4 + 1;
  for (const match of matches.filter((item) => item.key.endsWith("-M5") && item.status === "done")) {
    const loser = match.winnerId === match.slot0 ? match.slot1 : match.slot0;
    if (loser && loser !== BYE && !placed.has(loser)) placed.set(loser, { from: thirdFrom, to: size / 2 + size / 4, kind: "eliminated" });
  }
  for (const match of matches.filter((item) => item.key.endsWith("-M4") && item.status === "done")) {
    const loser = match.winnerId === match.slot0 ? match.slot1 : match.slot0;
    if (loser && loser !== BYE && !placed.has(loser)) placed.set(loser, { from: fourthFrom, to: size, kind: "eliminated" });
  }

  return playerIds.map((playerId) => {
    const row = placed.get(playerId);
    if (!row) return { playerId, from: 0, to: 0, kind: "active" as const };
    return { playerId, ...row };
  });
}
