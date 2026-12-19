"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { qrIsOpen, subscribeQr } from "@/components/qr-overlay";
import { FullSheet } from "@/components/full-sheet";
import { BracketBoard } from "@/components/bracket-board";
import { MatchWall } from "@/components/match-wall";
import type { MatchCardView, RoundView, StandingView } from "@/lib/view";

const OPTIONS = [0, 15, 30, 45, 60];

function readRotar(fallback: number) {
  const params = new URLSearchParams(window.location.search);
  const raw = params.get("rotar") ?? window.localStorage.getItem("rpt-rotar") ?? String(fallback);
  const parsed = Number(raw);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
}

function subscribeRotar(onChange: () => void) {
  window.addEventListener("rpt-rotar", onChange);
  return () => window.removeEventListener("rpt-rotar", onChange);
}

export function TvStage({
  id,
  title,
  size,
  live,
  ready,
  done,
  byes,
  standings,
  losers,
  winners,
  grand,
  initialRotar = 0,
  initialView = "tablero",
}: {
  id: string;
  title: string;
  size: number;
  live: MatchCardView[];
  ready: MatchCardView[];
  done: MatchCardView[];
  byes: number;
  standings: StandingView[];
  losers: RoundView[];
  winners: RoundView[];
  grand: MatchCardView[];
  initialRotar?: number;
  initialView?: "tablero" | "cuadro";
}) {
  const [view, setView] = useState<"tablero" | "cuadro">(initialView);
  const seconds = useSyncExternalStore(
    subscribeRotar,
    () => readRotar(initialRotar),
    () => initialRotar,
  );
  const qrOpen = useSyncExternalStore(subscribeQr, qrIsOpen, () => false);

  useEffect(() => {
    if (!seconds || qrOpen) return;
    const timer = setInterval(() => {
      setView((current) => (current === "tablero" ? "cuadro" : "tablero"));
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds, qrOpen]);

  function choose(next: number) {
    window.localStorage.setItem("rpt-rotar", String(next));
    window.dispatchEvent(new Event("rpt-rotar"));
  }

  return (
    <div className="flex h-dvh flex-col bg-cloth text-ink">
      <header className="flex shrink-0 items-center justify-between gap-4 px-6 py-2">
        <div className="min-w-0">
          <p className="truncate font-display text-2xl font-semibold">{title}</p>
        </div>
        <div className="flex items-center gap-2">
          <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "tablero" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("tablero")}>
            Tablero
          </button>
          <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "cuadro" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("cuadro")}>
            Cuadro
          </button>
          <label className="flex items-center gap-2 text-sm font-semibold">
            Rotar
            <select
              className="rounded-full border border-line bg-card px-3 py-2"
              value={seconds}
              onChange={(event) => choose(Number(event.target.value))}
              aria-label="Segundos entre tablero y cuadro"
            >
              {OPTIONS.map((option) => (
                <option key={option} value={option}>
                  {option === 0 ? "Apagado" : `${option} s`}
                </option>
              ))}
            </select>
          </label>
          <Link href={`/torneos/${id}`} className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
            Salir
          </Link>
        </div>
      </header>
      <div className="min-h-0 flex-1 overflow-hidden px-4 pb-3">
        {view === "tablero" ? (
          <MatchWall live={live} ready={ready} done={done} byes={byes} standings={standings} quiet fill />
        ) : size === 16 ? (
          <FullSheet losers={losers} winners={winners} grand={grand} fit controls={false} />
        ) : (
          <div className="h-full overflow-auto">
            <BracketBoard rounds={winners} initialZoom={size >= 64 ? 0.4 : 0.55} />
          </div>
        )}
      </div>
    </div>
  );
}
