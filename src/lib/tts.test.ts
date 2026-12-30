import { beforeEach, describe, expect, it, vi } from "vitest";
import { audioForText, parseTtsText, resetTtsCache, TTS_RATE, TTS_VOICE, TtsTimeoutError, ttsCacheSize } from "./tts";

vi.mock("node-edge-tts", () => ({
  EdgeTTS: class {
    async *streamAudio() {
      yield Buffer.alloc(0);
    }
  },
}));

describe("voz del servidor", () => {
  beforeEach(() => {
    resetTtsCache();
  });

  it("usa la voz Dalia de México a +6%", () => {
    expect(TTS_VOICE).toBe("es-MX-DaliaNeural");
    expect(TTS_RATE).toBe("+6%");
  });

  it("acepta solo un texto corto", () => {
    expect(parseTtsText({ text: "  Hola  " })).toBe("Hola");
    expect(parseTtsText({ text: "   " })).toBeNull();
    expect(parseTtsText({ text: "a".repeat(281) })).toBeNull();
    expect(parseTtsText({ text: 3 })).toBeNull();
  });

  it("guarda el audio y no vuelve a sintetizar el mismo texto", async () => {
    const synthesize = vi.fn(async () => Buffer.alloc(2048, 1));
    const first = await audioForText("Juan contra Pedro", synthesize);
    const second = await audioForText("Juan contra Pedro", synthesize);
    expect(first.byteLength).toBe(2048);
    expect(second).toBe(first);
    expect(synthesize).toHaveBeenCalledTimes(1);
    expect(ttsCacheSize().entries).toBe(1);
  });

  it("reintenta una vez si la primera síntesis falla", async () => {
    const synthesize = vi.fn(async () => {
      if (synthesize.mock.calls.length === 1) throw new Error("corte");
      return Buffer.alloc(2048, 3);
    });
    const audio = await audioForText("reintento", synthesize);
    expect(audio.byteLength).toBe(2048);
    expect(synthesize).toHaveBeenCalledTimes(2);
  });

  it("corta si la síntesis tarda demasiado", async () => {
    const synthesize = () => new Promise<Buffer>(() => undefined);
    await expect(audioForText("lento", synthesize, 20)).rejects.toBeInstanceOf(TtsTimeoutError);
    expect(ttsCacheSize().entries).toBe(0);
  });
});
