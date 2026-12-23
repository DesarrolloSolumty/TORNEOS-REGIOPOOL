import { describe, expect, it } from "vitest";
import { raceLabel, raceToForMatch, winnerSide } from "./race";

const base = { raceTo: 7, losersRaceTo: 5, finalRaceTo: 9 };

describe("carreras por lado", () => {
  it("usa la carrera de cada lado y hereda si viene vacía", () => {
    expect(raceToForMatch(base, "winners")).toBe(7);
    expect(raceToForMatch(base, "losers")).toBe(5);
    expect(raceToForMatch(base, "grand")).toBe(9);
    expect(raceToForMatch(base, "reset")).toBe(9);
    expect(raceToForMatch({ raceTo: 7, losersRaceTo: null, finalRaceTo: null }, "losers")).toBe(7);
    expect(raceToForMatch({ raceTo: 7 }, "grand")).toBe(7);
  });

  it("dice la carrera en una línea", () => {
    expect(raceLabel({ raceTo: 7 })).toBe("Carrera a 7");
    expect(raceLabel({ raceTo: 7, losersRaceTo: 5 })).toBe("Ganadores a 7 · Perdedores a 5");
  });

  it("en perdedores gana quien llega a esa carrera, no a la de ganadores", () => {
    expect(winnerSide(5, 3, 5)).toBe(0);
    expect(winnerSide(5, 3, 7)).toBeNull();
    expect(winnerSide(4, 9, 9)).toBe(1);
  });
});
