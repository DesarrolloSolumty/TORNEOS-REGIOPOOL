"use client";

import Link from "next/link";
import { useEffect, useState, useSyncExternalStore } from "react";
import { qrIsOpen, subscribeQr } from "@/components/qr-overlay";
import { FullSheet } from "@/components/full-sheet";
import { BracketBoard } from "@/components/bracket-board";
import { GroupCard } from "@/components/groups-board";
import { MatchWall } from "@/components/match-wall";
import { chunkGroups } from "@/lib/bracket-view";
import { TvVoiceBanner, TvVoiceControls, useTvVoice } from "@/components/tv-voice";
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
  groups = [],
  format = "double_elimination",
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
  groups?: { code: string; matches: MatchCardView[]; first: string | null; second: string | null }[];
  format?: string;
  initialRotar?: number;
  initialView?: "tablero" | "cuadro";
}) {
  const groupsFormat = format === "groups_knockout";
  const [view, setView] = useState<"mesas" | "grupos" | "llave" | "cuadro">(
    initialView === "cuadro" ? (groupsFormat ? "llave" : "cuadro") : "mesas",
  );
  const [groupPage, setGroupPage] = useState(0);
  const seconds = useSyncExternalStore(
    subscribeRotar,
    () => readRotar(initialRotar),
    () => initialRotar,
  );
  const qrOpen = useSyncExternalStore(subscribeQr, qrIsOpen, () => false);
  const voice = useTvVoice(live);

  const groupPages = chunkGroups(groups, 4);
  const groupsDone = groups.length > 0 && groups.every((group) => group.matches.every((match) => match.status === "done" || match.status === "bye"));
  const knockoutStarted = winners.some((round) => round.matches.some((match) => match.status === "live" || match.status === "ready" || match.status === "done"));

  useEffect(() => {
    if (!seconds || qrOpen) return;
    const timer = setInterval(() => {
      if (!groupsFormat) {
        setView((current) => (current === "mesas" ? "cuadro" : "mesas"));
        return;
      }
      if (!groupsDone && !knockoutStarted) {
        setView((current) => {
          if (current === "mesas") {
            setGroupPage(0);
            return "grupos";
          }
          if (current === "grupos" && groupPage < groupPages.length - 1) {
            setGroupPage((page) => page + 1);
            return "grupos";
          }
          return "mesas";
        });
        return;
      }
      setView((current) => (current === "mesas" ? "llave" : "mesas"));
    }, seconds * 1000);
    return () => clearInterval(timer);
  }, [seconds, qrOpen, groupsFormat, groupsDone, knockoutStarted, groupPage, groupPages.length]);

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
        <div className="flex flex-wrap items-center justify-end gap-2">
          <TvVoiceControls
            supported={voice.supported}
            wanted={voice.wanted}
            unlocked={voice.unlocked}
            repeat={voice.repeat}
            onToggle={() => void voice.toggleVoice()}
            onTest={() => void voice.testVoice()}
            onRepeat={voice.toggleRepeat}
          />
          <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "mesas" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("mesas")}>
            Mesas en vivo
          </button>
          {groupsFormat ? (
            <>
              <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "grupos" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("grupos")}>
                Grupos
              </button>
              <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "llave" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("llave")}>
                Eliminación directa
              </button>
            </>
          ) : (
            <button type="button" className={`rounded-full px-4 py-2 text-sm font-semibold ${view === "cuadro" ? "bg-felt text-white" : "border border-line"}`} onClick={() => setView("cuadro")}>
              Cuadro
            </button>
          )}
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
      <TvVoiceBanner text={voice.speaking} />
      <div className="min-h-0 flex-1 overflow-hidden px-4 pb-3">
        {view === "mesas" ? (
          <MatchWall live={live} ready={ready} done={done} byes={byes} standings={standings} quiet fill onRepeat={voice.repeatMatch} />
        ) : view === "grupos" ? (
          <div className="flex h-full min-h-0 flex-col gap-2 overflow-hidden">
            <div className="flex items-center justify-between gap-2">
              <p className="font-display text-xl font-semibold">
                Grupos {groupPages[groupPage]?.[0]?.code ?? ""}–{groupPages[groupPage]?.at(-1)?.code ?? ""}
              </p>
              <div className="flex gap-2">
                <button type="button" className="rounded-full border border-line px-3 py-1 text-sm font-semibold" onClick={() => setGroupPage((page) => Math.max(0, page - 1))}>
                  Anterior
                </button>
                <button
                  type="button"
                  className="rounded-full border border-line px-3 py-1 text-sm font-semibold"
                  onClick={() => setGroupPage((page) => Math.min(groupPages.length - 1, page + 1))}
                >
                  Siguiente
                </button>
              </div>
            </div>
            <div className="grid min-h-0 flex-1 grid-cols-2 grid-rows-2 gap-2 overflow-hidden">
              {(groupPages[groupPage] ?? []).map((group) => (
                <div key={group.code} className="min-h-0 overflow-hidden">
                  <GroupCard group={group} compact />
                </div>
              ))}
            </div>
          </div>
        ) : view === "llave" ? (
          <div className="h-full overflow-auto">
            <BracketBoard rounds={winners} initialZoom={size >= 64 ? 0.35 : 0.5} />
          </div>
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
