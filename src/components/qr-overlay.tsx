"use client";

import { useEffect, useSyncExternalStore } from "react";
import type { MatchCardView } from "@/lib/view";

type QrPayload = {
  label: string;
  tableNumber: string | null;
  players: string[];
  qrDataUrl: string;
};

let current: QrPayload | null = null;
const listeners = new Set<() => void>();

function emit() {
  listeners.forEach((listener) => listener());
}

export function openQr(match: MatchCardView) {
  if (!match.qrDataUrl) return;
  openQrImage({
    label: match.label,
    tableNumber: match.tableNumber,
    players: match.players.map((player) => player.name),
    qrDataUrl: match.qrDataUrl,
  });
}

export function openQrImage(payload: QrPayload) {
  current = payload;
  emit();
}

export function closeQr() {
  if (!current) return;
  current = null;
  emit();
}

export function subscribeQr(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

export function getQr() {
  return current;
}

export function qrIsOpen() {
  return current != null;
}

export function QrOverlay() {
  const match = useSyncExternalStore(subscribeQr, getQr, () => null);

  useEffect(() => {
    if (!match) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") closeQr();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [match]);

  if (!match) return null;
  const mesa = match.tableNumber ? `Mesa ${match.tableNumber}` : "Sin mesa";

  return (
    <div className="fixed inset-0 z-[80] flex items-center justify-center bg-ink/75 p-4" onClick={closeQr}>
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`QR de ${match.label}`}
        className="flex max-h-[96vh] max-w-[96vw] flex-col items-center gap-3 rounded-3xl bg-card px-6 py-4"
        onClick={(event) => event.stopPropagation()}
      >
        <div className="text-center">
          <p className="font-display text-4xl font-semibold xl:text-5xl">{match.label}</p>
          <p className="text-lg text-muted">
            {mesa}
            {match.players.length ? ` · ${match.players.join(" · ")}` : ""}
          </p>
        </div>
        {/* El PNG del QR se agranda en la tele; los módulos deben verse nítidos. */}
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={match.qrDataUrl}
          alt={`QR para anotar ${match.label}`}
          className="h-[min(72vh,70vw)] w-auto max-w-full bg-white p-3"
          style={{ imageRendering: "pixelated" }}
        />
        <button type="button" onClick={closeQr} className="rounded-full bg-felt px-6 py-2 text-lg font-semibold text-white">
          Cerrar
        </button>
      </div>
    </div>
  );
}
