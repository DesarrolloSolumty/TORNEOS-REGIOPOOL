import { beforeEach, describe, expect, it, vi } from "vitest";

const audioForText = vi.fn();

vi.mock("@/lib/tts", async () => {
  const actual = await vi.importActual<typeof import("@/lib/tts")>("@/lib/tts");
  return { ...actual, audioForText: (...args: unknown[]) => audioForText(...args) };
});

import { POST } from "./route";
import { TtsTimeoutError } from "@/lib/tts";

function post(body: unknown) {
  return POST(
    new Request("http://local/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    }),
  );
}

describe("POST /api/tts", () => {
  beforeEach(() => {
    audioForText.mockReset();
  });

  it("rechaza texto vacío o demasiado largo", async () => {
    expect((await post({ text: "  " })).status).toBe(400);
    expect((await post({ text: "a".repeat(281) })).status).toBe(400);
    expect(audioForText).not.toHaveBeenCalled();
  });

  it("devuelve el MP3", async () => {
    audioForText.mockResolvedValue(Buffer.alloc(2400, 2));
    const response = await post({ text: "Siguiente partida, Ronda 1 de ganadores: Juan contra Pedro, Mesa 3" });
    expect(response.status).toBe(200);
    expect(response.headers.get("Content-Type")).toBe("audio/mpeg");
    expect(response.headers.get("Cache-Control")).toBe("private, max-age=300");
    expect((await response.arrayBuffer()).byteLength).toBe(2400);
  });

  it("responde 504 si la voz tarda y 502 si falla", async () => {
    audioForText.mockRejectedValueOnce(new TtsTimeoutError());
    expect((await post({ text: "Hola" })).status).toBe(504);
    audioForText.mockRejectedValueOnce(new Error("sin red"));
    expect((await post({ text: "Hola" })).status).toBe(502);
  });
});
