import { describe, expect, it } from "vitest";
import { groupMatchPatch, type GroupPersistRow } from "./tournament";
import type { GroupMatch } from "./groups/engine";

function liveRow(partial: Partial<GroupPersistRow> = {}): GroupPersistRow {
  return {
    slot0PlayerId: "ana",
    slot0Bye: false,
    slot1PlayerId: "beto",
    slot1Bye: false,
    score0: 3,
    score1: 2,
    winnerId: null,
    winnerBye: false,
    auto: false,
    status: "live",
    durationMs: null,
    finishedAt: null,
    timerRunning: true,
    timerStartedAt: new Date("2026-12-24T18:00:00.000Z"),
    timerAccumulatedMs: 12000,
    ...partial,
  };
}

function readyMatch(partial: Partial<GroupMatch> = {}): GroupMatch {
  return {
    key: "G-B-M3",
    groupCode: "B",
    bracket: "group",
    side: "group",
    roundIndex: 1,
    matchIndex: 1,
    label: "B · Ganadores",
    columnLabel: "Grupo B",
    slot0: "ana",
    slot1: "beto",
    slot0Label: "Ganador apertura 1",
    slot1Label: "Ganador apertura 2",
    winnerTo: null,
    loserTo: null,
    score0: null,
    score1: null,
    winnerId: null,
    auto: false,
    status: "ready",
    ...partial,
  };
}

describe("cronómetro al guardar un grupo", () => {
  it("no toca otra partida en vivo con marcador parcial y reloj corriendo", () => {
    const row = liveRow();
    expect(groupMatchPatch(row, readyMatch())).toBeNull();
  });

  it("si hay que reescribir esa partida en vivo, conserva reloj y marcador", () => {
    const row = liveRow();
    const patch = groupMatchPatch(row, readyMatch({ auto: true }));
    expect(patch).not.toBeNull();
    expect(patch?.status).toBe("live");
    expect(patch?.timerRunning).toBe(true);
    expect(patch?.timerStartedAt?.toISOString()).toBe("2026-12-24T18:00:00.000Z");
    expect(patch?.timerAccumulatedMs).toBe(12000);
    expect(patch?.score0).toBe(3);
    expect(patch?.score1).toBe(2);
  });

  it("al terminar una partida sí detiene su propio cronómetro", () => {
    const row = liveRow({ score0: 5, score1: 3 });
    const patch = groupMatchPatch(
      row,
      readyMatch({ status: "done", winnerId: "ana", score0: 5, score1: 3 }),
      new Date("2026-12-24T18:10:00.000Z"),
    );
    expect(patch?.status).toBe("done");
    expect(patch?.timerRunning).toBe(false);
    expect(patch?.timerStartedAt).toBeNull();
    expect(patch?.score0).toBe(5);
    expect(patch?.score1).toBe(3);
  });
});
