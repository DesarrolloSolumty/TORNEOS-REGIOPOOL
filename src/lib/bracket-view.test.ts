import { describe, expect, it } from "vitest";
import { chunkGroups, defaultGroupsTab, slotsOverlap } from "./bracket-view";

describe("vista del cuadro", () => {
  it("parte los grupos de cuatro en cuatro", () => {
    expect(chunkGroups(["A", "B", "C", "D", "E"]).map((page) => page.join(""))).toEqual(["ABCD", "E"]);
  });

  it("abre en grupos mientras falte un partido y pasa a la llave cuando ya terminaron", () => {
    const open = [{ matches: [{ status: "live" }, { status: "done" }] }];
    const closed = [{ matches: [{ status: "done" }, { status: "bye" }] }];
    expect(defaultGroupsTab(open, [{ matches: [{ status: "pending" }] }])).toBe("grupos");
    expect(defaultGroupsTab(closed, [{ matches: [{ status: "pending" }] }])).toBe("llave");
    expect(defaultGroupsTab(open, [{ matches: [{ status: "live" }] }])).toBe("llave");
  });

  it("deja un hueco entre partidos de la misma ronda", () => {
    expect(slotsOverlap(8, 92, 20)).toBe(false);
    expect(slotsOverlap(16, 72, 16)).toBe(false);
  });
});
