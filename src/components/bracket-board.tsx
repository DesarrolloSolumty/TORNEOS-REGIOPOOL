"use client";

import Link from "next/link";
import { useState } from "react";
import { LiveClock } from "@/components/live-clock";
import { MatchLegend } from "@/components/match-legend";
import { bracketRowHeight } from "@/lib/bracket-view";
import { cx } from "@/lib/cx";
import type { MatchCardView, RoundView } from "@/lib/view";

const MATCH_H = 92;
const GAP = 20;
const ROW = bracketRowHeight(MATCH_H, GAP);
const MATCH_W = 232;
const GUTTER = 56;
const COL = MATCH_W + GUTTER;
const HEAD = 56;
const PAD = 20;

function tone(status: MatchCardView["status"]) {
  if (status === "live") return "rp-match rp-match-live";
  if (status === "ready") return "rp-match rp-match-ready";
  if (status === "done" || status === "bye") return "rp-match rp-match-done";
  return "rp-match rp-match-wait";
}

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
        <MatchLegend />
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
              const slot = height / Math.max(round.matches.length, 1);
              return round.matches.map((match, index) => {
                const done = match.status === "done" || match.status === "bye";
                return (
                  <Link
                    key={match.matchKey}
                    href={match.href}
                    className={cx("absolute flex flex-col justify-center overflow-hidden rounded-xl px-2.5 py-1.5", tone(match.status))}
                    style={{
                      top: PAD + HEAD + index * slot + (slot - MATCH_H) / 2,
                      left: PAD + roundIndex * COL,
                      width: MATCH_W,
                      height: MATCH_H,
                    }}
                  >
                    <span className="flex items-center justify-between gap-2 text-[10px] font-semibold uppercase tracking-wide text-muted">
                      <span className="shrink-0">{match.label}</span>
                      {match.status === "live" ? (
                        <span className="inline-flex items-center gap-1 rounded-full bg-felt px-2 py-0.5 text-white">
                          <span className="rp-pulse size-1.5 rounded-full bg-white" />
                          {match.tableNumber ? `Mesa ${match.tableNumber}` : "En mesa"}
                        </span>
                      ) : match.status === "ready" ? (
                        <span className="rounded-full bg-warn-soft px-2 py-0.5 text-gold">Siguiente</span>
                      ) : match.timer ? (
                        <LiveClock elapsedMs={match.timer.elapsedMs} running={match.timer.running} className="text-xs text-felt" />
                      ) : null}
                    </span>
                    {match.players.map((player, playerIndex) => (
                      <span
                        key={playerIndex}
                        className={cx(
                          "flex items-baseline justify-between gap-2 rounded-md px-1",
                          done && player.winner && "rp-winner-row",
                          done && !player.winner && "rp-loser-row",
                        )}
                      >
                        <span className={cx("truncate text-sm", (player.bye || player.pending) && "italic text-muted")}>
                          {player.name}
                          {done && player.winner ? " ✓" : ""}
                        </span>
                        <span className={cx("font-display text-sm tabular", done && player.winner && "rounded-full bg-felt/15 px-1.5 text-felt")}>
                          {player.score == null ? "" : player.score}
                        </span>
                      </span>
                    ))}
                  </Link>
                );
              });
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
