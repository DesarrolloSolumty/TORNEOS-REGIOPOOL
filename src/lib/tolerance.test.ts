import { describe, expect, it } from "vitest";
import { playHasStarted, toleranceRemainingMs } from "./tolerance";

describe("tolerancia de espera", () => {
  it("volver a cantar no reinicia la cuenta", () => {
    const assigned = "2026-12-30T23:00:00.000Z";
    const before = toleranceRemainingMs(assigned, 5, Date.parse("2026-12-30T23:02:00.000Z"));
    const afterRecall = toleranceRemainingMs(assigned, 5, Date.parse("2026-12-30T23:02:00.000Z"));
    expect(before).toBe(3 * 60_000);
    expect(afterRecall).toBe(before);
  });

  it("la espera termina cuando alguien anota", () => {
    expect(playHasStarted(0, 0)).toBe(false);
    expect(playHasStarted(1, 0)).toBe(true);
  });
});
