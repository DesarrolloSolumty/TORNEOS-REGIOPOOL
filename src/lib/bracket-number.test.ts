import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { BYE, createSeededBracket } from "./bracket";
import { checkBracketNumber, playersMissingNumber } from "./bracket-number";

describe("número en el bracket", () => {
  it("rechaza un número fuera de 1..N", () => {
    expect(checkBracketNumber(0, 16, [])).toMatch(/1 al 16/);
    expect(checkBracketNumber(17, 16, [])).toMatch(/1 al 16/);
    expect(checkBracketNumber(1.5, 16, [])).toMatch(/1 al 16/);
    expect(checkBracketNumber(8, 16, [])).toBeNull();
  });

  it("rechaza un número ocupado y deja pasar el del mismo jugador", () => {
    expect(checkBracketNumber(4, 16, [4, 5])).toMatch(/ya está ocupado/);
    expect(checkBracketNumber(4, 16, [4, 5], 4)).toBeNull();
  });

  it("al empezar, dice quién no tiene número", () => {
    expect(playersMissingNumber([
      { name: "Ana", bracketNumber: 1 },
      { name: "Beto", bracketNumber: null },
      { name: "Coco", bracketNumber: null },
    ])).toEqual(["Beto", "Coco"]);
  });

  it("un hueco entre dos números es Pase y avanza al otro", () => {
    const lines = ["s1", null, "s3", "s4"];
    const { state } = createSeededBracket(16, lines);
    expect(state.matches["W-A-1"].players).toEqual(["s1", BYE]);
    expect(state.matches["W-A-1"].winnerId).toBe("s1");
    expect(state.matches["W-A-2"].players).toEqual(["s3", "s4"]);
    expect(state.matches["W-A-2"].status).toBe("ready");
  });

  it("ya no existe el sorteo", () => {
    const tournament = readFileSync("src/lib/tournament.ts", "utf8");
    const actions = readFileSync("src/app/actions.ts", "utf8");
    const page = readFileSync("src/app/torneos/[id]/jugadores/page.tsx", "utf8");
    expect(tournament).not.toContain("shufflePlayers");
    expect(actions).not.toContain("shuffleAction");
    expect(page).not.toContain("Sortear");
    expect(page).not.toContain("semilla");
  });
});