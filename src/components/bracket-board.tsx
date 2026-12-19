"use client";

import Link from "next/link";
import { useState } from "react";
import { LiveClock } from "@/components/live-clock";
import { cx } from "@/lib/cx";
import type { RoundView } from "@/lib/view";

const ROW = 88;
const MATCH_H = 76;
const MATCH_W = 232;
const GUTTER = 56;
const COL = MATCH_W + GUTTER;
const HEAD = 72;
const PAD = 20;

export function BracketBoard({ rounds, initialZoom }: { rounds: RoundView[]; initialZoom: number }) {
  const [zoom, setZoom] = useState(initialZoom);
  const first = rounds[0]?.matches.length ?? 1;
  const height = Math.max(first, 1) * ROW;
  const width = Math.max(rounds.length, 1) * COL;
  const canvasW = width + PAD * 2;
  const canvasH = height + HEAD + PAD;

  return (
    <div>
      <div className="mb-3 flex flex-wrap items-center gap-2">
        <button type="button" className="grid size-10 place-items-center rounded-full border border-line bg-card text-lg font-semibold" onClick={() => setZoom((value) => Math.max(0.35, Math.round((value - 0.1) * 10) / 10))} aria-label="Alejar">
          −
        </button>
        <span className="min-w-14 text-center text-sm font-semibold tabular">{Math.round(zoom * 100)}%</span>
        <button type="button" className="grid size-10 place-items-center rounded-full border border-line bg-card text-lg font-semibold" onClick={() => setZoom((value) => Math.min(1.3, Math.round((value + 0.1) * 10) / 10))} aria-label="Acercar">
          +
        </button>
        <p className="text-sm text-muted">Desliza para recorrer el cuadro.</p>
      </div>
      <div className="overflow-auto rounded-3xl border border-line bg-card/50">
        <div style={{ width: canvasW * zoom, height: canvasH * zoom }}>
          <div className="relative" style={{ width: canvasW, height: canvasH, transform: `scale(${zoom})`, transformOrigin: "top left" }}>
            {rounds.map((round, roundIndex) => (
              <div key={round.title + roundIndex} className="absolute" style={{ left: PAD + roundIndex * COL, top: PAD, width: MATCH_W }}>
                <p className="font-display text-sm font-semibold leading-tight">{round.title}</p>
                {round.subtitle ? <p className="text-[11px] leading-tight text-muted">{round.subtitle}</p> : null}
              </div>
            ))}
            <svg className="absolute text-line" style={{ top: PAD + HEAD, left: PAD }} width={width} height={height} aria-hidden>
              {rounds.slice(0, -1).flatMap((round, roundIndex) => {
                const next = rounds[roundIndex + 1];
                if (!next) return [];
                const srcSlot = height / round.matches.length;
                const dstSlot = height / next.matches.length;
                return round.matches.map((_, index) => {
                  const y1 = index * srcSlot + srcSlot / 2;
                  const destIndex = next.matches.length === round.matches.length ? index : Math.floor(index / 2);
                  const y2 = destIndex * dstSlot + dstSlot / 2;
                  const x1 = roundIndex * COL + MATCH_W;
                  const x2 = (roundIndex + 1) * COL;
                  const mid = x1 + GUTTER / 2;
                  return (
                    <path
                      key={`${roundIndex}-${index}`}
                      d={`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`}
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                    />
                  );
                });
              })}
            </svg>
            {rounds.map((round, roundIndex) => {
              const slot = height / round.matches.length;
              return round.matches.map((match, index) => (
                <Link
                  key={match.matchKey}
                  href={match.href}
                  className={cx(
                    "absolute flex flex-col justify-center rounded-xl border bg-card px-2.5 py-1.5 shadow-sm",
                    match.status === "live" && "border-felt ring-2 ring-felt/40",
                    match.status === "ready" && "border-gold/50",
                    match.status === "done" && "border-line",
                    match.status === "bye" && "border-dashed border-line bg-surface",
                    match.status === "pending" && "border-line",
                  )}
                  style={{
                    top: PAD + HEAD + index * slot + slot / 2 - MATCH_H / 2,
                    left: PAD + roundIndex * COL,
                    width: MATCH_W,
                    height: MATCH_H,
                  }}
                >
                  <span className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    <span className="shrink-0">{match.label}</span>
                    {match.status === "live" && match.timer ? (
                      <LiveClock elapsedMs={match.timer.elapsedMs} running={match.timer.running} className="text-xs text-felt" />
                    ) : match.tableNumber ? (
                      <span>Mesa {match.tableNumber}</span>
                    ) : null}
                  </span>
                  {match.players.map((player, playerIndex) => (
                    <span key={playerIndex} className="flex items-baseline justify-between gap-2">
                      <span className={cx("truncate text-sm", player.winner && "font-semibold text-felt", (player.bye || player.pending) && "italic text-muted")}>
                        {player.name}
                      </span>
                      <span className={cx("font-display text-sm tabular", player.winner && "text-felt")}>
                        {player.score == null ? "" : player.score}
                      </span>
                    </span>
                  ))}
                </Link>
              ));
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
