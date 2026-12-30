import { describe, expect, it } from "vitest";
import { BYE } from "../bracket/types";
import { buildSingleElimination, recordSingleResult, replaySingle, seatSingle, singleChampion } from "./engine";

function players(count: number) {
  return Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, bracketNumber: index + 1 }));
}

describe("eliminación directa", () => {
  it("arma 8, 16 y 32 con final", () => {
    expect(buildSingleElimination(8)).toHaveLength(7);
    expect(buildSingleElimination(16)).toHaveLength(15);
    expect(buildSingleElimination(32)).toHaveLength(31);
    expect(buildSingleElimination(8).some((match) => match.key === "K-F")).toBe(true);
  });

  it("el pase avanza solo cuando falta el rival", () => {
    const matches = buildSingleElimination(8);
    seatSingle(matches, 8, players(7));
    const first = matches.find((match) => match.slot0 === "p1" || match.slot1 === "p1");
    expect(first?.auto).toBe(true);
    expect(first?.winnerId).toBe("p1");
    const next = matches.find((match) => match.key === first?.winnerTo?.key);
    expect(next?.slot0 === "p1" || next?.slot1 === "p1").toBe(true);
  });

  it("llega a campeón en 8, 16 y 32", () => {
    for (const size of [8, 16, 32] as const) {
      const list = players(size);
      const matches = buildSingleElimination(size);
      seatSingle(matches, size, list);
      for (let guard = 0; guard < size * 2; guard += 1) {
        const ready = matches.find((match) => match.status === "ready" && match.slot0 !== BYE && match.slot1 !== BYE);
        if (!ready?.slot0) break;
        recordSingleResult(matches, ready.key, ready.slot0, [5, 2]);
      }
      expect(singleChampion(matches)).toBeTruthy();
      expect(matches.find((match) => match.key === "K-F")?.status).toBe("done");
    }
  });

  it("repite resultados aunque lleguen desordenados", () => {
    const list = players(8);
    const played = buildSingleElimination(8);
    seatSingle(played, 8, list);
    const first = played.filter((match) => match.roundIndex === 1 && !match.auto);
    const results = first.map((match) => ({ key: match.key, winnerId: match.slot0 as string, scores: [5, 1] as [number, number] }));
    const again = replaySingle(8, list, [...results].reverse());
    expect(again.filter((match) => match.roundIndex === 1 && match.status === "done")).toHaveLength(4);
  });
});
