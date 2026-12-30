import { describe, expect, it, vi } from "vitest";
import { playQueuedAnnouncement } from "./announce-playback";

describe("reproducción del canto", () => {
  it("pide el audio antes del timbre y reutiliza el mismo MP3 al repetir", async () => {
    const blob = new Blob([new Uint8Array(2048)], { type: "audio/mpeg" });
    const order: string[] = [];
    const fetchAudio = vi.fn(async () => {
      order.push("fetch");
      return blob;
    });
    const playChime = vi.fn(async () => {
      order.push("chime");
    });
    const playBlob = vi.fn(async (played: Blob) => {
      order.push(played === blob ? "same" : "other");
    });
    const speak = vi.fn(async () => undefined);
    const pause = vi.fn(async () => undefined);
    await playQueuedAnnouncement("Siguiente partida", true, { fetchAudio, playChime, playBlob, speak, pause });
    expect(order).toEqual(["fetch", "chime", "same", "same"]);
    expect(fetchAudio).toHaveBeenCalledTimes(1);
    expect(pause).toHaveBeenCalledWith(550);
    expect(speak).not.toHaveBeenCalled();
  });

  it("si /api/tts falla, canta con la voz del navegador", async () => {
    const playChime = vi.fn(async () => undefined);
    const playBlob = vi.fn(async () => undefined);
    const speak = vi.fn(async () => undefined);
    await playQueuedAnnouncement("Siguiente partida", false, {
      fetchAudio: async () => {
        throw new Error("sin red");
      },
      playChime,
      playBlob,
      speak,
      pause: async () => undefined,
    });
    expect(playChime).toHaveBeenCalledTimes(1);
    expect(playBlob).not.toHaveBeenCalled();
    expect(speak).toHaveBeenCalledWith("Siguiente partida");
  });

  it("si el MP3 no se puede reproducir, cae a speechSynthesis", async () => {
    const blob = new Blob([new Uint8Array(2048)], { type: "audio/mpeg" });
    const speak = vi.fn(async () => undefined);
    await playQueuedAnnouncement("Siguiente partida", true, {
      fetchAudio: async () => blob,
      playChime: async () => undefined,
      playBlob: async () => {
        throw new Error("autoplay");
      },
      speak,
      pause: async () => undefined,
    });
    expect(speak).toHaveBeenCalledTimes(2);
  });

  it("si solo falla la repetición, no vuelve a cantar con la voz del navegador", async () => {
    const blob = new Blob([new Uint8Array(2048)], { type: "audio/mpeg" });
    const speak = vi.fn(async () => undefined);
    let plays = 0;
    await playQueuedAnnouncement("Siguiente partida", true, {
      fetchAudio: async () => blob,
      playChime: async () => undefined,
      playBlob: async () => {
        plays += 1;
        if (plays === 2) throw new Error("corte");
      },
      speak,
      pause: async () => undefined,
    });
    expect(plays).toBe(2);
    expect(speak).not.toHaveBeenCalled();
  });
});
