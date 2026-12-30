export type AnnouncementDeps = {
  fetchAudio: (text: string) => Promise<Blob>;
  playChime: () => Promise<void>;
  playBlob: (blob: Blob) => Promise<void>;
  speak: (text: string) => Promise<void>;
  pause: (ms: number) => Promise<void>;
};

export async function playQueuedAnnouncement(text: string, repeat: boolean, deps: AnnouncementDeps) {
  let blob: Blob | null = null;
  try {
    blob = await deps.fetchAudio(text);
  } catch {
    blob = null;
  }

  try {
    await deps.playChime();
  } catch {
    // El anuncio sigue aunque falle el timbre.
  }

  const speakFallback = async () => {
    await deps.speak(text);
  };

  if (blob) {
    let played = false;
    try {
      await deps.playBlob(blob);
      played = true;
    } catch {
      played = false;
    }
    if (played) {
      if (repeat) {
        await deps.pause(550);
        try {
          await deps.playBlob(blob);
        } catch {
          // La primera pasada ya se oyó. No se vuelve a cantar con otra voz.
        }
      }
      return;
    }
  }

  await speakFallback();
  if (repeat) {
    await deps.pause(550);
    await speakFallback();
  }
}

export async function fetchAnnouncementAudio(text: string, timeoutMs = 8000): Promise<Blob> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const response = await fetch("/api/tts", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text }),
      signal: controller.signal,
      cache: "no-store",
    });
    if (!response.ok) throw new Error("La voz del servidor no respondió.");
    const blob = await response.blob();
    if (blob.size < 100) throw new Error("El audio llegó vacío.");
    return blob;
  } finally {
    clearTimeout(timer);
  }
}

export function playAudioBlob(blob: Blob): Promise<void> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob);
    const audio = new Audio(url);
    const finish = (error?: Error) => {
      audio.onended = null;
      audio.onerror = null;
      URL.revokeObjectURL(url);
      if (error) reject(error);
      else resolve();
    };
    audio.onended = () => finish();
    audio.onerror = () => finish(new Error("No se pudo reproducir el audio."));
    void audio.play().catch((error: unknown) => {
      finish(error instanceof Error ? error : new Error("No se pudo reproducir el audio."));
    });
  });
}
