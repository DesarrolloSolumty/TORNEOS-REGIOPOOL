import { describe, expect, it } from "vitest";
import {
  BYE,
  canEditResult,
  clearResult,
  createSeededBracket,
  crossedDropOrder,
  eliminationBands,
  generateBracket,
  readyMatchIds,
  recordResult,
  seedPositions,
  standings,
  updateScores,
  type BracketDefinition,
  type BracketSize,
  type BracketState,
  type MatchNode,
} from "./index";

function ids(size: BracketSize): string[] {
  return Array.from({ length: size }, (_, i) => `s${i + 1}`);
}

function take(size: BracketSize, count: number): string[] {
  return ids(size).slice(0, count);
}

function seedOf(id: string): number {
  return Number(id.slice(1));
}

function playAll(
  def: BracketDefinition,
  state: BracketState,
  pick: (players: [string, string], node: MatchNode) => string,
) {
  for (let guard = 0; guard < def.matches.length * 3; guard += 1) {
    if (state.championId) return;
    const nextId = readyMatchIds(def, state)[0];
    if (!nextId) return;
    const match = state.matches[nextId];
    const players = match.players as [string, string];
    recordResult(def, state, nextId, pick(players, def.byId[nextId]), [5, 3]);
  }
}

function higherSeedWins(players: [string, string]): string {
  return seedOf(players[0]) < seedOf(players[1]) ? players[0] : players[1];
}

function mulberry32(seed: number) {
  let a = seed >>> 0;
  return () => {
    a += 0x6d2b79f5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function randomWinner(rng: () => number) {
  return (players: [string, string]) => (rng() < 0.5 ? players[0] : players[1]);
}

function expectFullPlacements(
  def: BracketDefinition,
  state: BracketState,
  playerIds: string[],
  opts?: { everyBand?: boolean },
) {
  const rows = standings(def, state, playerIds);
  expect(state.championId).toBeTruthy();
  expect(rows.filter((row) => row.kind === "active")).toHaveLength(0);
  expect(new Set(rows.map((row) => row.playerId)).size).toBe(playerIds.length);

  const champions = rows.filter((row) => row.kind === "champion");
  const finalists = rows.filter((row) => row.kind === "finalist");
  expect(champions).toHaveLength(1);
  expect(finalists).toHaveLength(1);
  expect(champions[0]?.from).toBe(1);
  expect(finalists[0]?.from).toBe(2);

  for (const band of eliminationBands(def.size)) {
    const group = rows.filter((row) => row.from === band.from && row.to === band.to);
    const humansPossible = band.to - band.from + 1;
    expect(group.length).toBeLessThanOrEqual(humansPossible);
    if (opts?.everyBand) expect(group.length).toBe(humansPossible);
  }

  expect(rows.filter((row) => row.kind !== "active")).toHaveLength(playerIds.length);
}

function dropTokens(def: BracketDefinition) {
  const possible = new Map<string, Set<string>>();
  const token = (matchId: string) => `L:${matchId}`;

  for (const round of def.losersRounds) {
    for (const id of round.matchIds) {
      const node = def.byId[id];
      const sets = node.sources.map((source) => {
        if (source.kind === "loser" && source.matchId) return new Set([token(source.matchId)]);
        if (source.kind === "winner" && source.matchId) return new Set(possible.get(source.matchId) ?? []);
        return new Set<string>();
      });

      const mixedDrop =
        node.sources.some((source) => source.kind === "loser") &&
        node.sources.some((source) => source.kind === "winner");
      if (round.matchIds.length > 1 && mixedDrop) {
        const dropped = node.sources.find((source) => source.kind === "loser");
        const droppedFrom = def.byId[dropped?.matchId ?? ""];
        const survivorSet = sets[node.sources.findIndex((source) => source.kind === "winner")] ?? new Set<string>();
        const childIds = (droppedFrom?.sources ?? [])
          .filter((source) => source.kind === "winner" && source.matchId)
          .map((source) => source.matchId as string);
        for (const childId of childIds) {
          expect(survivorSet.has(token(childId)), `${id} reencuentra al perdedor de ${childId}`).toBe(false);
        }
      }

      possible.set(id, new Set([...sets[0], ...sets[1]]));
    }
  }
}

describe("siembra y bandas", () => {
  it("la tabla histórica de siembra sigue en el módulo", () => {
    expect(seedPositions(16)).toEqual([1, 16, 8, 9, 4, 13, 5, 12, 2, 15, 7, 10, 3, 14, 6, 11]);
    expect(seedPositions(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    expect(crossedDropOrder(4)).toEqual([1, 0, 3, 2]);
    expect(crossedDropOrder(1)).toEqual([0]);
  });

  it("arma las bandas de lugar de la hoja y las siguientes", () => {
    expect(eliminationBands(16)).toEqual([
      { from: 13, to: 16 },
      { from: 9, to: 12 },
      { from: 7, to: 8 },
      { from: 5, to: 6 },
      { from: 4, to: 4 },
      { from: 3, to: 3 },
    ]);
    expect(eliminationBands(32).map((band) => `${band.from}-${band.to}`)).toEqual([
      "25-32",
      "17-24",
      "13-16",
      "9-12",
      "7-8",
      "5-6",
      "4-4",
      "3-3",
    ]);
    expect(eliminationBands(64).map((band) => `${band.from}-${band.to}`)).toEqual([
      "49-64",
      "33-48",
      "25-32",
      "17-24",
      "13-16",
      "9-12",
      "7-8",
      "5-6",
      "4-4",
      "3-3",
    ]);
  });
});

describe("estructura de la hoja de 16", () => {
  const def = generateBracket(16);

  it("tiene 15 de ganadores, 14 de perdedores y la gran final", () => {
    expect(def.matches.filter((match) => match.side === "winners")).toHaveLength(15);
    expect(def.matches.filter((match) => match.side === "losers")).toHaveLength(14);
    expect(def.winnersRounds.map((round) => round.matchIds.length)).toEqual([8, 4, 2, 1]);
    expect(def.losersRounds.map((round) => round.matchIds.length)).toEqual([4, 4, 2, 2, 1, 1]);
    expect(def.byId.GF.sources.map((source) => source.matchId)).toEqual(["W-D-1", "L-6-1"]);
    expect(def.byId["W-D-1"].label).toBe("D1");
    expect(def.byId["L-6-1"].label).toBe("3ro");
  });

  it("cruza perdedores como la hoja: A8/A7… y caídas B2, B1, B4, B3 luego C2, C1", () => {
    expect(def.losersRounds[0]?.matchIds.map((id) => def.byId[id].label)).toEqual([
      "A8/A7",
      "A6/A5",
      "A4/A3",
      "A2/A1",
    ]);
    expect(def.losersRounds[1]?.matchIds.map((id) => def.byId[id].dropLabel)).toEqual([
      "Perdedor B2",
      "Perdedor B1",
      "Perdedor B4",
      "Perdedor B3",
    ]);
    expect(def.losersRounds[3]?.matchIds.map((id) => def.byId[id].dropLabel)).toEqual([
      "Perdedor C2",
      "Perdedor C1",
    ]);
    expect(def.byId["L-6-1"].dropLabel).toBe("Perdedor D1");
    expect(def.byId["W-A-8"].loserTo).toEqual({ matchId: "L-1-1", slot: 0 });
    expect(def.byId["W-A-7"].loserTo).toEqual({ matchId: "L-1-1", slot: 1 });
    expect(def.byId["W-A-1"].loserTo).toEqual({ matchId: "L-1-4", slot: 1 });
    expect(def.byId["W-B-2"].loserTo).toEqual({ matchId: "L-2-1", slot: 1 });
    expect(def.byId["W-C-2"].loserTo).toEqual({ matchId: "L-4-1", slot: 1 });
    expect(def.byId["W-C-1"].loserTo).toEqual({ matchId: "L-4-2", slot: 1 });
    expect(def.byId["W-D-1"].loserTo?.matchId).toBe("L-6-1");
    expect(def.byId["L-6-1"].winnerTo).toEqual({ matchId: "GF", slot: 1 });
    expect(def.byId["W-D-1"].winnerTo).toEqual({ matchId: "GF", slot: 0 });
  });
});

describe.each([16, 32, 64] as const)("simulación completa de %i", (size) => {
  const def = generateBracket(size);

  it("no reencuentra de inmediato al caer de ganadores", () => {
    dropTokens(def);
  });

  it("termina con la siembra alta de campeona y todos colocados", () => {
    const players = ids(size);
    const state = createSeededBracket(size, players, false).state;
    playAll(def, state, higherSeedWins);
    expect(state.championId).toBe("s1");
    expect(state.resetTriggered).toBe(false);
    expectFullPlacements(def, state, players, { everyBand: true });
    const rows = standings(def, state, players);
    const third = rows.find((row) => row.from === 3 && row.to === 3);
    const fourth = rows.find((row) => row.from === 4 && row.to === 4);
    expect(third?.kind).toBe("eliminated");
    expect(fourth?.kind).toBe("eliminated");
    for (const band of eliminationBands(size)) {
      const group = rows.filter((row) => row.from === band.from && row.to === band.to);
      expect(group).toHaveLength(band.to - band.from + 1);
    }
  });

  it("con revancha: si gana perdedores se juega otra final", () => {
    const players = ids(size);
    const state = createSeededBracket(size, players, true).state;
    playAll(def, state, (pair) => pair[0]);
    const grand = state.matches.GF;
    expect(grand.status).toBe("complete");
    if (grand.winnerId === grand.players[1]) {
      expect(state.resetTriggered).toBe(true);
      expect(state.matches.GFR.status).toBe("complete");
    }
    expect(state.championId).toBeTruthy();
    expectFullPlacements(def, state, players);
  });

  it("varias siembras al azar terminan con lugares únicos", () => {
    for (let seed = 1; seed <= 4; seed += 1) {
      const players = ids(size);
      const state = createSeededBracket(size, players, seed % 2 === 0).state;
      const rng = mulberry32(seed * 1000 + size);
      playAll(def, state, randomWinner(rng));
      expectFullPlacements(def, state, players);
      const beat = new Map<string, string>();
      for (const node of def.matches) {
        const match = state.matches[node.id];
        if (match.status !== "complete" || match.auto) continue;
        const [a, b] = match.players;
        if (!a || !b || !match.winnerId || a === BYE || b === BYE) continue;
        const loser = a === match.winnerId ? b : a;
        if (node.side === "winners") beat.set(match.winnerId, loser);
        const mixed =
          node.sources.some((source) => source.kind === "loser") &&
          node.sources.some((source) => source.kind === "winner");
        if (node.side === "losers" && mixed && node.id !== def.losersFinalId) {
          const slot = node.sources.findIndex((source) => source.kind === "loser") as 0 | 1;
          const dropped = match.players[slot];
          const opponent = match.players[slot === 0 ? 1 : 0];
          if (dropped && opponent) {
            expect(beat.get(dropped), `${dropped} reedita de inmediato en ${node.id}`).not.toBe(opponent);
          }
        }
      }
    }
  });
});

describe("BYE", () => {
  it("el número 1 va arriba, el N abajo, y un hueco es Pase", () => {
    const lines: Array<string | null> = ids(16);
    lines[1] = null;
    lines[15] = null;
    const { state } = createSeededBracket(16, lines);
    expect(state.matches["W-A-1"].players).toEqual(["s1", BYE]);
    expect(state.matches["W-A-1"].auto).toBe(true);
    expect(state.matches["W-A-1"].winnerId).toBe("s1");
    expect(state.matches["W-A-8"].players[1]).toBe(BYE);
    expect(state.matches["W-A-8"].players[0]).toBe("s15");
  });

  it("11 de 16: las líneas vacías de abajo son Pase y el cuadro termina", () => {
    const players = take(16, 11);
    const { def, state } = createSeededBracket(16, players);
    expect(state.matches["W-A-6"].players).toEqual(["s11", BYE]);
    expect(state.matches["W-A-6"].winnerId).toBe("s11");
    expect(state.matches["W-A-7"].players).toEqual([BYE, BYE]);
    playAll(def, state, higherSeedWins);
    expect(state.championId).toBe("s1");
    expectFullPlacements(def, state, players);
    expect(standings(def, state, players).some((row) => row.playerId === BYE)).toBe(false);
  });

  it("20 de 32 y 40 de 64 completan con Pase en las líneas vacías", () => {
    for (const [size, count] of [
      [32, 20],
      [64, 40],
    ] as const) {
      const players = take(size, count);
      const { def, state } = createSeededBracket(size, players);
      const lastReal = def.winnersRounds[0]?.matchIds[Math.floor((count - 1) / 2)];
      expect(state.matches[lastReal ?? ""].players.some((player) => player && player !== BYE)).toBe(true);
      playAll(def, state, higherSeedWins);
      expectFullPlacements(def, state, players);
    }
  });

  it("un BYE que cae a perdedores da el pase al otro", () => {
    const { def, state } = createSeededBracket(16, take(16, 11));
    const autoLosers = def.matches.filter((node) => node.side === "losers" && state.matches[node.id].auto);
    expect(autoLosers.length).toBeGreaterThan(0);
    for (const node of autoLosers) {
      const match = state.matches[node.id];
      const byes = match.players.filter((player) => player === BYE).length;
      expect(byes).toBeGreaterThan(0);
      if (byes === 1) expect(match.winnerId).not.toBe(BYE);
    }
  });
});

describe("gran final con y sin revancha", () => {
  it("sin revancha el ganador de perdedores se queda con el título en un solo partido", () => {
    const { def, state } = createSeededBracket(16, ids(16), false);
    playAll(def, state, (pair, node) => (node.id === "GF" ? pair[1] : higherSeedWins(pair)));
    expect(state.resetTriggered).toBe(false);
    expect(state.matches.GFR.status).not.toBe("complete");
    expect(state.championId).toBe(state.matches.GF.players[1]);
    expect(standings(def, state, ids(16)).find((row) => row.playerId === state.matches.GF.players[0])?.from).toBe(2);
  });

  it("con revancha, si gana perdedores se arma el segundo partido y de ahí sale el campeón", () => {
    const { def, state } = createSeededBracket(16, ids(16), true);
    playAll(def, state, (pair, node) => {
      if (node.id === "GF") return pair[1];
      if (node.id === "GFR") return pair[0];
      return higherSeedWins(pair);
    });
    expect(state.resetTriggered).toBe(true);
    expect(state.matches.GFR.status).toBe("complete");
    expect(state.championId).toBe(state.matches.GFR.winnerId);
    expect(state.championId).toBe(state.matches.GF.players[0]);
    const rows = standings(def, state, ids(16));
    expect(rows.find((row) => row.playerId === state.matches.GF.players[1])?.from).toBe(2);
    expect(rows.find((row) => row.kind === "champion")?.playerId).toBe(state.championId);
  });

  it("con revancha encendida, si gana el de ganadores no hay segundo partido", () => {
    const { def, state } = createSeededBracket(16, ids(16), true);
    playAll(def, state, (pair, node) => (node.id === "GF" ? pair[0] : higherSeedWins(pair)));
    expect(state.resetTriggered).toBe(false);
    expect(state.championId).toBe(state.matches.GF.players[0]);
    expect(state.matches.GFR.players).toEqual([null, null]);
  });
});

describe("corregir un resultado", () => {
  it("deshace el avance si lo de adelante no ha empezado y bloquea si ya se jugó", () => {
    const { def, state } = createSeededBracket(16, ids(16), false);
    recordResult(def, state, "W-A-1", "s1", [5, 2]);
    expect(state.matches["W-B-1"].players[0]).toBe("s1");
    const loserSlot = def.byId["W-A-1"].loserTo;
    expect(loserSlot).toBeTruthy();
    expect(state.matches[loserSlot!.matchId].players[loserSlot!.slot]).toBe("s2");

    clearResult(def, state, "W-A-1");
    expect(state.matches["W-A-1"].status).toBe("ready");
    expect(state.matches["W-A-1"].winnerId).toBeNull();
    expect(state.matches["W-B-1"].players[0]).toBeNull();
    expect(state.matches[loserSlot!.matchId].players[loserSlot!.slot]).toBeNull();

    recordResult(def, state, "W-A-1", "s2", [5, 4]);
    expect(state.matches["W-B-1"].players[0]).toBe("s2");
    expect(state.matches[loserSlot!.matchId].players[loserSlot!.slot]).toBe("s1");

    recordResult(def, state, "W-A-2", "s3", [5, 3]);
    recordResult(def, state, "W-B-1", "s2", [5, 1]);
    expect(canEditResult(def, state, "W-A-1").ok).toBe(false);
    expect(() => clearResult(def, state, "W-A-1")).toThrow(/adelante|siguiente/i);

    updateScores(state, "W-A-1", [5, 0]);
    expect(state.matches["W-A-1"].scores).toEqual([5, 0]);
    expect(state.matches["W-A-1"].winnerId).toBe("s2");

    clearResult(def, state, "W-B-1");
    expect(canEditResult(def, state, "W-A-1").ok).toBe(true);
    clearResult(def, state, "W-A-1");
    expect(state.matches["W-B-1"].players[0]).toBeNull();
  });

  it("bloquea la corrección si el partido siguiente ya tiene el reloj andando", () => {
    const { def, state } = createSeededBracket(16, ids(16), false);
    recordResult(def, state, "W-A-1", "s1", [5, 1]);
    recordResult(def, state, "W-A-2", "s3", [5, 2]);
    expect(state.matches["W-B-1"].status).toBe("ready");
    expect(canEditResult(def, state, "W-A-1", new Set(["W-B-1"])).ok).toBe(false);
  });

  it("al corregir también recoge los pases que se habían encadenado", () => {
    const players = take(16, 11);
    const { def, state } = createSeededBracket(16, players, false);
    const ready = readyMatchIds(def, state);
    expect(ready.length).toBeGreaterThan(0);
    const matchId = ready[0];
    const before = structuredClone(state.matches[matchId].players);
    const winner = state.matches[matchId].players[0];
    expect(winner && winner !== BYE).toBeTruthy();
    recordResult(def, state, matchId, winner!, [5, 4]);
    clearResult(def, state, matchId);
    expect(state.matches[matchId].players).toEqual(before);
    expect(state.matches[matchId].status).toBe("ready");
  });
});
