"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import {
  announcementClaimKey,
  buildMatchAnnouncement,
  claimVoiceSlot,
  detectNewAnnouncements,
  detectRecallAnnouncements,
  pickSpanishVoice,
  snapshotAnnounceNonces,
  snapshotLiveMatches,
  textAlreadyQueued,
  type AnnounceMatch,
} from "@/lib/announce";
import { fetchAnnouncementAudio, playAudioBlob, playQueuedAnnouncement } from "@/lib/announce-playback";
import type { MatchCardView } from "@/lib/view";

const VOICE_KEY = "rpt-voz";
const REPEAT_KEY = "rpt-voz-repetir";
const SAMPLE = "Siguiente partida, Ronda de ganadores: Juan contra Pedro, Mesa 3.";

type QueueItem = { text: string };

function speechSupported() {
  return typeof window !== "undefined" && "speechSynthesis" in window;
}

function audioSupported() {
  return typeof window !== "undefined" && (typeof Audio !== "undefined" || speechSupported());
}

const SILENT_WAV = "data:audio/wav;base64,UklGRiQAAABXQVZFZm10IBAAAAABAAEAQB8AAAB9AAACABAAZGF0YQAAAAA=";

function subscribePrefs(onChange: () => void) {
  window.addEventListener("storage", onChange);
  window.addEventListener("rpt-voz", onChange);
  return () => {
    window.removeEventListener("storage", onChange);
    window.removeEventListener("rpt-voz", onChange);
  };
}

function readFlag(key: string) {
  try {
    return window.localStorage.getItem(key) === "1";
  } catch {
    return false;
  }
}

function writeFlag(key: string, value: boolean) {
  try {
    window.localStorage.setItem(key, value ? "1" : "0");
  } catch {
    // La tele puede bloquear el almacenamiento.
  }
  window.dispatchEvent(new Event("rpt-voz"));
}

function wait(ms: number) {
  return new Promise<void>((resolve) => {
    window.setTimeout(resolve, ms);
  });
}

async function playChime(context: AudioContext) {
  const now = context.currentTime;
  const tones = [
    { freq: 784, start: 0, duration: 0.18 },
    { freq: 1046, start: 0.16, duration: 0.28 },
  ];
  for (const tone of tones) {
    const oscillator = context.createOscillator();
    const gain = context.createGain();
    oscillator.type = "sine";
    oscillator.frequency.value = tone.freq;
    gain.gain.setValueAtTime(0.0001, now + tone.start);
    gain.gain.exponentialRampToValueAtTime(0.08, now + tone.start + 0.03);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + tone.start + tone.duration);
    oscillator.connect(gain);
    gain.connect(context.destination);
    oscillator.start(now + tone.start);
    oscillator.stop(now + tone.start + tone.duration + 0.02);
  }
  await wait(550);
}

function speakOnce(text: string, voice: SpeechSynthesisVoice | null) {
  return new Promise<void>((resolve) => {
    const utterance = new SpeechSynthesisUtterance(text);
    utterance.lang = "es-MX";
    utterance.rate = 0.96;
    if (voice) utterance.voice = voice;
    utterance.onend = () => resolve();
    utterance.onerror = () => resolve();
    window.speechSynthesis.speak(utterance);
  });
}

export function useTvVoice(live: MatchCardView[]) {
  const supported = useSyncExternalStore(subscribePrefs, audioSupported, () => true);
  const wanted = useSyncExternalStore(subscribePrefs, () => readFlag(VOICE_KEY), () => false);
  const repeat = useSyncExternalStore(subscribePrefs, () => readFlag(REPEAT_KEY), () => false);
  const [unlocked, setUnlocked] = useState(false);
  const [speaking, setSpeaking] = useState<string | null>(null);
  const previous = useRef<ReturnType<typeof snapshotLiveMatches> | null>(null);
  const queue = useRef<QueueItem[]>([]);
  const pumping = useRef(false);
  const repeatRef = useRef(false);
  const unlockedRef = useRef(false);
  const audioRef = useRef<AudioContext | null>(null);
  const voiceRef = useRef<SpeechSynthesisVoice | null>(null);
  const announced = useRef(new Set<string>());
  const previousNonces = useRef<Record<string, number> | null>(null);
  const speakingRef = useRef<string | null>(null);
  const manualAt = useRef(0);

  useEffect(() => {
    repeatRef.current = repeat;
  }, [repeat]);

  useEffect(() => {
    unlockedRef.current = unlocked;
  }, [unlocked]);

  useEffect(() => {
    if (!speechSupported()) return;
    const load = () => {
      voiceRef.current = pickSpanishVoice(window.speechSynthesis.getVoices());
    };
    load();
    window.speechSynthesis.addEventListener("voiceschanged", load);
    return () => {
      window.speechSynthesis.removeEventListener("voiceschanged", load);
      window.speechSynthesis.cancel();
    };
  }, []);

  async function unlock() {
    if (!audioSupported()) return false;
    try {
      const context = audioRef.current ?? new AudioContext();
      audioRef.current = context;
      if (context.state === "suspended") await context.resume();
    } catch {
      // Sin timbre, la voz puede seguir.
    }
    try {
      const primer = new Audio(SILENT_WAV);
      primer.volume = 0.01;
      await primer.play();
      primer.pause();
    } catch {
      // Chrome puede pedir otro clic; el anuncio cae a la voz del navegador.
    }
    if (speechSupported()) {
      window.speechSynthesis.cancel();
      const spoken = new SpeechSynthesisUtterance(" ");
      spoken.volume = 0;
      spoken.lang = "es-MX";
      window.speechSynthesis.speak(spoken);
    }
    setUnlocked(true);
    unlockedRef.current = true;
    writeFlag(VOICE_KEY, true);
    return true;
  }

  async function pump() {
    if (pumping.current) return;
    pumping.current = true;
    while (queue.current.length > 0) {
      const item = queue.current.shift();
      if (!item) break;
      speakingRef.current = item.text;
      setSpeaking(item.text);
      await playQueuedAnnouncement(item.text, repeatRef.current, {
        fetchAudio: (text) => fetchAnnouncementAudio(text),
        playChime: async () => {
          if (audioRef.current) await playChime(audioRef.current);
        },
        playBlob: (blob) => playAudioBlob(blob),
        speak: async (text) => {
          if (speechSupported()) await speakOnce(text, voiceRef.current);
        },
        pause: wait,
      });
      await wait(700);
    }
    speakingRef.current = null;
    setSpeaking(null);
    pumping.current = false;
  }

  function enqueue(text: string, manual = false, allowRepeatText = false) {
    if (!unlockedRef.current || !audioSupported()) return;
    if (!allowRepeatText && textAlreadyQueued(text, speakingRef.current, queue.current.map((item) => item.text))) return;
    if (manual) {
      const now = Date.now();
      if (now - manualAt.current < 800) return;
      manualAt.current = now;
    }
    queue.current.push({ text });
    void pump();
  }
  const enqueueRef = useRef(enqueue);
  useEffect(() => {
    enqueueRef.current = enqueue;
  });

  useEffect(() => {
    const matches = live as AnnounceMatch[];
    if (previous.current == null) {
      previous.current = snapshotLiveMatches(matches);
      previousNonces.current = snapshotAnnounceNonces(live);
      return;
    }
    const fresh = detectNewAnnouncements(previous.current, matches);
    previous.current = snapshotLiveMatches(matches);
    if (previousNonces.current == null) {
      previousNonces.current = snapshotAnnounceNonces(live);
      if (!unlockedRef.current) return;
    }
    const recalls = detectRecallAnnouncements(previousNonces.current, live);
    previousNonces.current = snapshotAnnounceNonces(live);
    if (!unlockedRef.current) return;
    const recalledKeys = new Set(recalls.map((match) => match.matchKey));
    const pending = live.filter((match) => fresh.some((item) => item.matchKey === match.matchKey) || recalledKeys.has(match.matchKey));
    for (const match of pending) {
      const claim = announcementClaimKey(match.matchKey, match.tableNumber, match.announceNonce);
      if (announced.current.has(claim)) continue;
      try {
        if (!claimVoiceSlot(window.localStorage, claim, Date.now())) continue;
      } catch {
        // Si no hay almacenamiento, esta pestaña sí puede cantar.
      }
      announced.current.add(claim);
      enqueueRef.current(buildMatchAnnouncement(match), false, recalledKeys.has(match.matchKey));
    }
  }, [live]);

  async function toggleVoice() {
    if (wanted && unlocked) {
      queue.current = [];
      window.speechSynthesis?.cancel();
      setSpeaking(null);
      setUnlocked(false);
      unlockedRef.current = false;
      writeFlag(VOICE_KEY, false);
      return;
    }
    await unlock();
  }

  async function testVoice() {
    const ok = unlockedRef.current || (await unlock());
    if (!ok) return;
    enqueue(SAMPLE, true);
  }

  function repeatMatch(match: MatchCardView) {
    void (async () => {
      const ok = unlockedRef.current || (await unlock());
      if (!ok) return;
      enqueue(buildMatchAnnouncement(match), true);
    })();
  }

  function toggleRepeat() {
    writeFlag(REPEAT_KEY, !repeat);
  }

  return {
    supported,
    wanted,
    unlocked,
    repeat,
    speaking,
    toggleVoice,
    testVoice,
    repeatMatch,
    toggleRepeat,
  };
}

export function TvVoiceControls({
  supported,
  wanted,
  unlocked,
  repeat,
  onToggle,
  onTest,
  onRepeat,
}: {
  supported: boolean;
  wanted: boolean;
  unlocked: boolean;
  repeat: boolean;
  onToggle: () => void;
  onTest: () => void;
  onRepeat: () => void;
}) {
  if (!supported) {
    return <p className="text-xs text-muted">Este navegador no puede reproducir el canto.</p>;
  }
  const active = wanted && unlocked;
  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onToggle}
        className={`rounded-full px-4 py-2 text-sm font-semibold ${active ? "bg-felt text-white" : "border border-line bg-card"}`}
      >
        {active ? "Voz activa" : "Activar voz"}
      </button>
      <button type="button" onClick={onTest} className="rounded-full border border-line bg-card px-4 py-2 text-sm font-semibold">
        Probar voz
      </button>
      <button
        type="button"
        onClick={onRepeat}
        aria-pressed={repeat}
        className={`rounded-full px-3 py-2 text-sm font-semibold ${repeat ? "bg-ok-soft text-felt" : "border border-line bg-card text-muted"}`}
      >
        Repetir 2 veces
      </button>
      {wanted && !unlocked ? <p className="text-xs font-semibold text-gold">Falta un clic para activar el audio en esta pestaña.</p> : null}
    </div>
  );
}

export function TvVoiceBanner({ text }: { text: string | null }) {
  if (!text) return null;
  return (
    <p className="mx-4 mb-2 truncate rounded-full bg-felt px-4 py-1.5 text-center text-sm font-semibold text-white" role="status">
      {text}
    </p>
  );
}
