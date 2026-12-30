import { describe, expect, it } from "vitest";
import {
  announcementClaimKey,
  buildMatchAnnouncement,
  claimVoiceSlot,
  detectNewAnnouncements,
  detectRecallAnnouncements,
  pickSpanishVoice,
  snapshotLiveMatches,
  textAlreadyQueued,
  type AnnounceMatch,
} from "./announce";

function match(partial: Partial<AnnounceMatch> & Pick<AnnounceMatch, "side" | "columnLabel">): AnnounceMatch {
  return {
    matchKey: partial.matchKey ?? "m1",
    status: partial.status ?? "live",
    roundIndex: partial.roundIndex ?? 0,
    tableNumber: partial.tableNumber === undefined ? "3" : partial.tableNumber,
    players: partial.players ?? [
      { name: "Juan" },
      { name: "Pedro" },
    ],
    side: partial.side,
    columnLabel: partial.columnLabel,
  };
}

describe("canto de partidas", () => {
  it("arma la frase de ganadores, perdedores y gran final", () => {
    expect(buildMatchAnnouncement(match({ side: "winners", roundIndex: 0, columnLabel: "Ganadores A", tableNumber: "3" }))).toBe(
      "Siguiente partida, Ronda 1 de ganadores: Juan contra Pedro, Mesa 3.",
    );
    expect(buildMatchAnnouncement(match({ side: "losers", roundIndex: 1, columnLabel: "Caen de B", tableNumber: "4" }))).toBe(
      "Siguiente partida, Ronda 2 de perdedores: Juan contra Pedro, Mesa 4.",
    );
    expect(buildMatchAnnouncement(match({ side: "grand", columnLabel: "Gran final", tableNumber: "1" }))).toBe(
      "Siguiente partida, Gran final: Juan contra Pedro, Mesa 1.",
    );
  });

  it("arma la frase de grupos y de eliminación directa", () => {
    expect(buildMatchAnnouncement(match({ side: "group", columnLabel: "Grupo A", tableNumber: "2" }))).toBe(
      "Siguiente partida, Grupo A: Juan contra Pedro, Mesa 2.",
    );
    expect(buildMatchAnnouncement(match({ side: "knockout", columnLabel: "Cuartos", tableNumber: "1" }))).toBe(
      "Siguiente partida, Cuartos de final: Juan contra Pedro, Mesa 1.",
    );
    expect(buildMatchAnnouncement(match({ side: "knockout", columnLabel: "Semifinales", tableNumber: "2" }))).toBe(
      "Siguiente partida, Semifinal: Juan contra Pedro, Mesa 2.",
    );
    expect(buildMatchAnnouncement(match({ side: "final", columnLabel: "Final", tableNumber: "1" }))).toBe(
      "Siguiente partida, Final: Juan contra Pedro, Mesa 1.",
    );
  });

  it("omite la mesa cuando no hay número", () => {
    expect(buildMatchAnnouncement(match({ side: "winners", columnLabel: "Ganadores A", tableNumber: null }))).toBe(
      "Siguiente partida, Ronda 1 de ganadores: Juan contra Pedro.",
    );
    expect(buildMatchAnnouncement(match({ side: "group", columnLabel: "Grupo B", tableNumber: "  " }))).toBe(
      "Siguiente partida, Grupo B: Juan contra Pedro.",
    );
  });

  it("no canta el snapshot inicial y sí una partida que entra en vivo", () => {
    const live = match({ matchKey: "W-A-1", side: "winners", columnLabel: "Ganadores A", tableNumber: "1" });
    expect(detectNewAnnouncements(null, [live])).toEqual([]);
    const initial = snapshotLiveMatches([live]);
    const next = match({ matchKey: "W-A-2", side: "winners", columnLabel: "Ganadores A", tableNumber: "2" });
    expect(detectNewAnnouncements(initial, [live, next]).map((item) => item.matchKey)).toEqual(["W-A-2"]);
  });

  it("prefiere la voz Dalia de México antes que otras voces en español", () => {
    const picked = pickSpanishVoice([
      { name: "Microsoft Sabina", lang: "es-MX" },
      { name: "Microsoft Dalia Online (Natural)", lang: "es-MX" },
      { name: "Google español", lang: "es-ES" },
    ]);
    expect(picked?.name).toBe("Microsoft Dalia Online (Natural)");
    expect(pickSpanishVoice([{ name: "Paulina", lang: "es-MX" }, { name: "Dalia", lang: "en-US" }])?.name).toBe("Paulina");
    expect(
      pickSpanishVoice([
        { name: "Microsoft Raul", lang: "es-MX" },
        { name: "Microsoft Sabina", lang: "es-MX" },
      ])?.name,
    ).toBe("Microsoft Sabina");
  });

  it("no vuelve a encolar el mismo canto y solo una pestaña lo reclama", () => {
    expect(textAlreadyQueued("Mesa 3", "Mesa 3", [])).toBe(true);
    expect(textAlreadyQueued("Mesa 3", null, ["Mesa 3"])).toBe(true);
    expect(textAlreadyQueued("Mesa 4", "Mesa 3", ["Mesa 3"])).toBe(false);
    const store = new Map<string, string>();
    const storage = {
      getItem: (key: string) => store.get(key) ?? null,
      setItem: (key: string, value: string) => {
        store.set(key, value);
      },
    };
    const claim = announcementClaimKey("G-A-M1", "2");
    expect(claimVoiceSlot(storage, claim, 1_000)).toBe(true);
    expect(claimVoiceSlot(storage, claim, 5_000)).toBe(false);
    expect(claimVoiceSlot(storage, claim, 22_000)).toBe(true);
  });

  it("un volver a cantar produce un solo anuncio nuevo", () => {
    const live = {
      matchKey: "W-A-1",
      announceNonce: 0,
      status: "live",
      tableNumber: "3",
      players: [{ name: "Juan" }, { name: "Pedro" }],
    };
    expect(detectRecallAnnouncements(null, [live])).toEqual([]);
    const recalled = { ...live, announceNonce: 1 };
    expect(detectRecallAnnouncements({ "W-A-1": 0 }, [recalled]).map((item) => item.matchKey)).toEqual(["W-A-1"]);
    expect(detectRecallAnnouncements({ "W-A-1": 1 }, [recalled])).toEqual([]);
    expect(announcementClaimKey("W-A-1", "3", 1)).not.toBe(announcementClaimKey("W-A-1", "3", 0));
  });

  it("no repite el canto si solo cambia el marcador, y sí si cambia la mesa", () => {
    const live = match({ matchKey: "W-A-1", side: "winners", columnLabel: "Ganadores A", tableNumber: "1" });
    const previous = snapshotLiveMatches([live]);
    const scored = match({
      matchKey: "W-A-1",
      side: "winners",
      columnLabel: "Ganadores A",
      tableNumber: "1",
      players: [
        { name: "Juan" },
        { name: "Pedro" },
      ],
    });
    expect(detectNewAnnouncements(previous, [scored])).toEqual([]);
    const moved = match({ matchKey: "W-A-1", side: "winners", columnLabel: "Ganadores A", tableNumber: "4" });
    expect(detectNewAnnouncements(previous, [moved]).map((item) => item.matchKey)).toEqual(["W-A-1"]);
  });
});
