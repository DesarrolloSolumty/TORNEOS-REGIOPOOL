import { describe, expect, it } from "vitest";
import { expressHidesPublicLinks, inferExpressWinner, parseExpressNames } from "./express";

describe("modo express", () => {
  it("lee nombres pegados en orden y deja vacíos como pase", () => {
    expect(parseExpressNames("Ana\n\nLuis\n", 4)).toEqual(["Ana", "", "Luis", ""]);
  });

  it("infiere al ganador solo si uno llegó a la carrera", () => {
    expect(inferExpressWinner(5, 3, 5, ["ana", "luis"])).toBe("ana");
    expect(inferExpressWinner(2, 5, 5, ["ana", "luis"])).toBe("luis");
    expect(() => inferExpressWinner(4, 3, 5, ["ana", "luis"])).toThrow("Nadie llegó a la carrera");
    expect(() => inferExpressWinner(5, 5, 5, ["ana", "luis"])).toThrow("Solo uno puede llegar a la carrera");
  });

  it("oculta los enlaces públicos solo en express", () => {
    expect(expressHidesPublicLinks("express")).toBe(true);
    expect(expressHidesPublicLinks("full")).toBe(false);
  });
});
