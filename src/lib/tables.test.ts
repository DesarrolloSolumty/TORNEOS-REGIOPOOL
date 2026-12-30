import { describe, expect, it } from "vitest";
import { checkEmail, planTableAssignments, queueOrder, type QueueMatch } from "./tables";

function match(partial: Partial<QueueMatch> & { id: string }): QueueMatch {
  return {
    auto: false,
    status: "ready",
    slot0PlayerId: "a",
    slot1PlayerId: "b",
    slot0Bye: false,
    slot1Bye: false,
    tableNumber: null,
    side: "winners",
    roundIndex: 0,
    matchIndex: 0,
    queuedAt: null,
    ...partial,
  };
}

describe("mesas automáticas", () => {
  it("ordena la fila por ronda, luego ganadores antes que perdedores", () => {
    const ordered = queueOrder([
      match({ id: "late", roundIndex: 1, matchIndex: 0 }),
      match({ id: "loser", side: "losers", roundIndex: 0, matchIndex: 0 }),
      match({ id: "early", roundIndex: 0, matchIndex: 1 }),
      match({ id: "bye", auto: true }),
      match({ id: "live", status: "live", tableNumber: "1" }),
    ]);
    expect(ordered.map((item) => item.id)).toEqual(["early", "loser", "late"]);
  });

  it("manda al final de la fila el partido devuelto y da la mesa al siguiente", () => {
    const returned = match({ id: "vuelve", matchIndex: 0, queuedAt: "2026-12-30T23:00:00.000Z" });
    const next = match({ id: "sigue", matchIndex: 1 });
    const later = match({ id: "despues", matchIndex: 2 });
    expect(queueOrder([returned, later, next]).map((item) => item.id)).toEqual(["sigue", "despues", "vuelve"]);
    const plan = planTableAssignments(1, true, [
      match({ id: "ocupada", status: "live", tableNumber: "2" }),
      returned,
      next,
    ]);
    expect(plan).toEqual([{ matchId: "sigue", tableNumber: "1" }]);
  });

  it("en grupos pone primero las aperturas y al final la eliminación", () => {
    const ordered = queueOrder([
      match({ id: "ko", side: "knockout", roundIndex: 11, matchIndex: 0 }),
      match({ id: "m5", side: "group", roundIndex: 2, matchIndex: 0 }),
      match({ id: "m3", side: "group", roundIndex: 1, matchIndex: 0 }),
      match({ id: "m1", side: "group", roundIndex: 0, matchIndex: 0 }),
    ]);
    expect(ordered.map((item) => item.id)).toEqual(["m1", "m3", "m5", "ko"]);
  });

  it("al empezar reparte las mesas libres a los primeros de la fila", () => {
    const plan = planTableAssignments(2, true, [
      match({ id: "a", matchIndex: 0 }),
      match({ id: "b", matchIndex: 1 }),
      match({ id: "c", matchIndex: 2 }),
    ]);
    expect(plan).toEqual([
      { matchId: "a", tableNumber: "1" },
      { matchId: "b", tableNumber: "2" },
    ]);
  });

  it("al liberar una mesa pasa el siguiente de la fila", () => {
    const plan = planTableAssignments(2, true, [
      match({ id: "playing", status: "live", tableNumber: "1" }),
      match({ id: "done", status: "done", tableNumber: "2" }),
      match({ id: "next", matchIndex: 3 }),
    ]);
    expect(plan).toEqual([{ matchId: "next", tableNumber: "2" }]);
  });

  it("si hay más mesas que partidos, deja mesas libres", () => {
    const plan = planTableAssignments(4, true, [match({ id: "only" })]);
    expect(plan).toEqual([{ matchId: "only", tableNumber: "1" }]);
  });

  it("sin cantidad de mesas no asigna nada", () => {
    expect(planTableAssignments(null, true, [match({ id: "a" })])).toEqual([]);
    expect(planTableAssignments(0, true, [match({ id: "a" })])).toEqual([]);
    expect(planTableAssignments(3, false, [match({ id: "a" })])).toEqual([]);
  });

  it("valida el correo solo si viene lleno", () => {
    expect(checkEmail("")).toBeNull();
    expect(checkEmail("edgar@correo.com")).toBeNull();
    expect(checkEmail("sin-arroba")).toMatch(/correo/);
  });
});
