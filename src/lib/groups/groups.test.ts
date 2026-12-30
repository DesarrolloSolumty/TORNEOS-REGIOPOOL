import { describe, expect, it } from "vitest";
import { BYE } from "../bracket/types";
import {
  buildGroupsKnockout,
  championOf,
  groupOf,
  recordGroupResult,
  replayGroups,
  seatGroups,
} from "./engine";

function players(count: number, size = 16) {
  return Array.from({ length: count }, (_, index) => ({ id: `p${index + 1}`, bracketNumber: index + 1 })).filter(
    (player) => player.bracketNumber <= size,
  );
}

function seated(size: number, list = players(size, size)) {
  const matches = buildGroupsKnockout(size);
  seatGroups(matches, list);
  return matches;
}

function play(matches: ReturnType<typeof seated>, key: string, winnerSlot: 0 | 1, scores: [number, number] = [5, 3]) {
  const match = matches.find((item) => item.key === key);
  const winner = winnerSlot === 0 ? match?.slot0 : match?.slot1;
  if (!winner || winner === BYE) throw new Error(`No hay ganador en ${key}`);
  recordGroupResult(matches, key, winner, scores);
}

describe("grupos de 4", () => {
  it("manda el número de tómbola al grupo", () => {
    expect(groupOf(1)).toEqual({ code: "A", place: 1, index: 0 });
    expect(groupOf(4)).toEqual({ code: "A", place: 4, index: 0 });
    expect(groupOf(5)).toEqual({ code: "B", place: 1, index: 1 });
    expect(groupOf(16)).toEqual({ code: "D", place: 4, index: 3 });
    expect(groupOf(64)).toEqual({ code: "P", place: 4, index: 15 });
  });

  it("arma 5 partidas por grupo y el cruce clásico", () => {
    const matches = buildGroupsKnockout(16);
    expect(matches.filter((match) => match.groupCode === "A")).toHaveLength(5);
    const m1 = matches.find((match) => match.key === "G-A-M1");
    const m3 = matches.find((match) => match.key === "G-A-M3");
    const m5 = matches.find((match) => match.key === "G-A-M5");
    expect(m1?.winnerTo).toEqual({ key: "G-A-M3", slot: 0 });
    expect(m1?.loserTo).toEqual({ key: "G-A-M4", slot: 0 });
    expect(m3?.winnerTo?.key).toBe("K-R1-1");
    expect(m5?.winnerTo?.key).toBe("K-R1-3");
    const upper = matches.find((match) => match.key === "K-R1-1");
    const lower = matches.find((match) => match.key === "K-R1-3");
    expect(upper?.slot0Label).toBe("1° Grupo A");
    expect(upper?.slot1Label).toBe("2° Grupo B");
    expect(lower?.slot0Label).toBe("1° Grupo B");
    expect(lower?.slot1Label).toBe("2° Grupo A");
    expect(matches.filter((match) => match.bracket === "knockout")).toHaveLength(7);
  });

  it("clasifica 1° con 2-0 y 2° con 2-1", () => {
    const matches = seated(16);
    play(matches, "G-A-M1", 0);
    play(matches, "G-A-M2", 0);
    play(matches, "G-A-M3", 0);
    play(matches, "G-A-M4", 0);
    play(matches, "G-A-M5", 0);
    const first = matches.find((match) => match.key === "K-R1-1");
    const second = matches.find((match) => match.key === "K-R1-3");
    expect(first?.slot0).toBe("p1");
    expect(second?.slot1).toBe("p3");
  });

  it("quien pierde ganadores puede ser 2° si gana el decisivo", () => {
    const matches = seated(16);
    play(matches, "G-A-M1", 0);
    play(matches, "G-A-M2", 0);
    play(matches, "G-A-M3", 0);
    play(matches, "G-A-M4", 0);
    play(matches, "G-A-M5", 1);
    expect(matches.find((match) => match.key === "K-R1-1")?.slot0).toBe("p1");
    expect(matches.find((match) => match.key === "K-R1-3")?.slot1).toBe("p2");
  });

  it("el que pierde la apertura puede salir 2° con 1-2 y el otro queda 4°", () => {
    const matches = seated(16);
    play(matches, "G-A-M1", 0);
    play(matches, "G-A-M2", 0);
    play(matches, "G-A-M3", 0);
    play(matches, "G-A-M4", 1);
    play(matches, "G-A-M5", 1);
    expect(matches.find((match) => match.key === "K-R1-3")?.slot1).toBe("p4");
    const elimination = matches.find((match) => match.key === "G-A-M4");
    expect(elimination?.winnerId).toBe("p4");
  });

  it("con 3 jugadores el pase avanza solo", () => {
    const list = players(16).filter((player) => player.bracketNumber !== 4);
    const matches = seated(16, list);
    const opening = matches.find((match) => match.key === "G-A-M2");
    expect(opening?.auto).toBe(true);
    expect(opening?.winnerId).toBe("p3");
    expect(matches.find((match) => match.key === "G-A-M3")?.slot1).toBe("p3");
    play(matches, "G-A-M1", 0);
    const losers = matches.find((match) => match.key === "G-A-M4");
    expect(losers?.auto).toBe(true);
    expect(losers?.winnerId).toBe("p2");
    expect(matches.find((match) => match.key === "G-A-M5")?.slot1).toBe("p2");
  });

  it("los del mismo grupo quedan en mitades opuestas", () => {
    const matches = buildGroupsKnockout(16);
    const firstA = matches.find((match) => match.key === "G-A-M3")?.winnerTo?.key;
    const secondA = matches.find((match) => match.key === "G-A-M5")?.winnerTo?.key;
    expect(firstA).toBe("K-R1-1");
    expect(secondA).toBe("K-R1-3");
    const semiOf = (key: string) => matches.find((match) => match.key === key)?.winnerTo?.key;
    expect(semiOf("K-R1-1")).toBe("K-R2-1");
    expect(semiOf("K-R1-3")).toBe("K-R2-2");
  });

  it("avanza solo hasta el campeón", () => {
    const matches = seated(16);
    for (let guard = 0; guard < 80; guard += 1) {
      const ready = matches.find((match) => match.status === "ready" && match.slot0 && match.slot1 && match.slot0 !== BYE && match.slot1 !== BYE);
      if (!ready) break;
      recordGroupResult(matches, ready.key, ready.slot0 as string, [5, 2]);
    }
    expect(championOf(matches)).toBe("p1");
    expect(matches.find((match) => match.key === "K-F")?.status).toBe("done");
  });

  it("aunque los resultados lleguen desordenados, el perdedor de ganadores cae al decisivo", () => {
    const list = players(16);
    const groupA = replayGroups(16, list, [
      { key: "G-A-M2", winnerId: "p3", scores: [5, 3] },
      { key: "G-A-M3", winnerId: "p1", scores: [5, 2] },
      { key: "G-A-M1", winnerId: "p1", scores: [5, 1] },
      { key: "G-A-M4", winnerId: "p2", scores: [5, 4] },
    ]);
    const decisiveA = groupA.find((match) => match.key === "G-A-M5");
    expect(decisiveA?.slot0).toBe("p3");
    expect(decisiveA?.slot1).toBe("p2");
    expect(decisiveA?.status).toBe("ready");

    const groupC = replayGroups(16, list, [
      { key: "G-C-M1", winnerId: "p9", scores: [5, 2] },
      { key: "G-C-M3", winnerId: "p9", scores: [5, 1] },
      { key: "G-C-M2", winnerId: "p11", scores: [5, 3] },
      { key: "G-C-M4", winnerId: "p10", scores: [5, 4] },
    ]);
    const decisiveC = groupC.find((match) => match.key === "G-C-M5");
    expect(decisiveC?.slot0).toBe("p11");
    expect(decisiveC?.slot1).toBe("p10");
    expect(decisiveC?.status).toBe("ready");
  });

  it("no cierra un partido al que todavía le falta un jugador", () => {
    const matches = seated(16);
    const winners = matches.find((match) => match.key === "G-A-M3");
    if (winners) winners.slot0 = "p1";
    expect(() => recordGroupResult(matches, "G-A-M3", "p1", [5, 2])).toThrow("Aún faltan jugadores en este partido.");
  });

  it("repite el cuadro desde los resultados guardados", () => {
    const list = players(16);
    const played = seated(16, list);
    play(played, "G-A-M1", 0, [4, 1]);
    const again = replayGroups(16, list, [{ key: "G-A-M1", winnerId: "p1", scores: [4, 1] }]);
    expect(again.find((match) => match.key === "G-A-M3")?.slot0).toBe("p1");
    expect(again.find((match) => match.key === "G-A-M4")?.slot0).toBe("p2");
  });
});
