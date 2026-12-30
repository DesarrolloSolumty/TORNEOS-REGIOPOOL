import { EdgeTTS } from "node-edge-tts";

export const TTS_VOICE = "es-MX-DaliaNeural";
export const TTS_RATE = "+6%";
export const TTS_TIMEOUT_MS = 7000;
export const TTS_MAX_CHARS = 280;
export const TTS_CACHE_LIMIT = 48;
export const TTS_CACHE_BYTES = 1_500_000;

type CacheEntry = { audio: Buffer; bytes: number };

const cache = new Map<string, CacheEntry>();
let cacheBytes = 0;

export function resetTtsCache() {
  cache.clear();
  cacheBytes = 0;
}

export function ttsCacheSize() {
  return { entries: cache.size, bytes: cacheBytes };
}

function remember(text: string, audio: Buffer) {
  const existing = cache.get(text);
  if (existing) {
    cache.delete(text);
    cacheBytes -= existing.bytes;
  }
  cache.set(text, { audio, bytes: audio.byteLength });
  cacheBytes += audio.byteLength;
  while (cache.size > TTS_CACHE_LIMIT || cacheBytes > TTS_CACHE_BYTES) {
    const oldest = cache.keys().next().value;
    if (oldest == null) break;
    const entry = cache.get(oldest);
    cache.delete(oldest);
    cacheBytes -= entry?.bytes ?? 0;
  }
}

function cached(text: string): Buffer | null {
  const entry = cache.get(text);
  if (!entry) return null;
  cache.delete(text);
  cache.set(text, entry);
  return entry.audio;
}

export function parseTtsText(body: unknown): string | null {
  if (!body || typeof body !== "object" || !("text" in body)) return null;
  const raw = (body as { text: unknown }).text;
  if (typeof raw !== "string") return null;
  const text = raw.trim();
  if (!text || text.length > TTS_MAX_CHARS) return null;
  return text;
}

export async function synthesizeDalia(text: string): Promise<Buffer> {
  const tts = new EdgeTTS({
    voice: TTS_VOICE,
    lang: "es-MX",
    outputFormat: "audio-24khz-48kbitrate-mono-mp3",
    rate: TTS_RATE,
    timeout: TTS_TIMEOUT_MS,
  });
  const chunks: Buffer[] = [];
  for await (const chunk of tts.streamAudio(text)) {
    if (Buffer.isBuffer(chunk)) chunks.push(chunk);
  }
  const audio = Buffer.concat(chunks);
  if (audio.byteLength < 100) throw new Error("La voz no devolvió audio.");
  return audio;
}

export class TtsTimeoutError extends Error {
  constructor() {
    super("La voz tardó demasiado.");
    this.name = "TtsTimeoutError";
  }
}

export async function audioForText(
  text: string,
  synthesize: (text: string) => Promise<Buffer> = synthesizeDalia,
  timeoutMs = TTS_TIMEOUT_MS,
): Promise<Buffer> {
  const hit = cached(text);
  if (hit) return hit;
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const audio = await Promise.race([
      synthesizeOnceOrRetry(text, synthesize),
      new Promise<Buffer>((_, reject) => {
        timer = setTimeout(() => reject(new TtsTimeoutError()), timeoutMs);
      }),
    ]);
    remember(text, audio);
    return audio;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

async function synthesizeOnceOrRetry(text: string, synthesize: (text: string) => Promise<Buffer>) {
  try {
    return await synthesize(text);
  } catch {
    return await synthesize(text);
  }
}
