"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { LiveClock } from "@/components/live-clock";
import { cx } from "@/lib/cx";
import type { MatchCardView, RoundView } from "@/lib/view";

const ROW = 68;
const MATCH_H = 58;
const MATCH_W = 150;
const GUTTER = 18;
const COL = MATCH_W + GUTTER;
const HEAD = 48;
const PAD = 12;
const BRIDGE = 28;

type Side = "losers" | "winners" | "grand";

type Column = {
  key: string;
  title: string;
  subtitle: string | null;
  matches: MatchCardView[];
  side: Side;
};

function buildColumns(losers: RoundView[], winners: RoundView[], grand: MatchCardView[]): Column[] {
  const playedGrand = grand.filter((match) => match.matchKey === "GF" || match.players.some((player) => !player.pending && !player.bye) || match.status === "live" || match.status === "done");
  const finalMatches = playedGrand.length > 0 ? playedGrand : grand.slice(0, 1);
  return [
    ...[...losers].reverse().map((round) => ({
      key: round.matches[0]?.matchKey ?? round.title,
      title: round.title,
      subtitle: round.subtitle,
      matches: round.matches,
      side: "losers" as const,
    })),
    ...winners.map((round) => ({
      key: `W-${round.title}`,
      title: round.title,
      subtitle: round.subtitle,
      matches: round.matches,
      side: "winners" as const,
    })),
    {
      key: "GF",
      title: "Gran final",
      subtitle: finalMatches.length > 1 ? "Revancha" : "Ganador",
      matches: finalMatches,
      side: "grand",
    },
  ];
}

export function FullSheet({
  losers,
  winners,
  grand,
  fit = false,
  controls = true,
}: {
  losers: RoundView[];
  winners: RoundView[];
  grand: MatchCardView[];
  fit?: boolean;
  controls?: boolean;
}) {
  const columns = buildColumns(losers, winners, grand);
  const xs: number[] = [];
  let cursor = PAD;
  columns.forEach((column, index) => {
    xs.push(cursor);
    cursor += COL;
    const next = columns[index + 1];
    if (next && column.side !== next.side) cursor += BRIDGE;
  });
  const canvasW = cursor + PAD;
  const base = Math.max(...columns.map((column) => column.matches.length), 1);
  const height = base * ROW;
  const canvasH = height + HEAD + PAD * 2;
  const frameRef = useRef<HTMLDivElement>(null);
  const adjusted = useRef(false);
  const [zoom, setZoom] = useState(1);

  useEffect(() => {
    if (!fit) return;
    const node = frameRef.current;
    if (!node) return;
    const apply = () => {
      if (adjusted.current) return;
      const width = node.clientWidth;
      const box = node.clientHeight;
      if (!width || !box) return;
      const next = Math.min(width / canvasW, box / canvasH, 1.05);
      setZoom(Math.max(0.35, Math.round(next * 100) / 100));
    };
    apply();
    const later = window.setTimeout(apply, 50);
    const observer = new ResizeObserver(apply);
    observer.observe(node);
    return () => {
      window.clearTimeout(later);
      observer.disconnect();
    };
  }, [fit, canvasW, canvasH]);

  function yOf(index: number, count: number) {
    return PAD + HEAD + (index + 0.5) * (height / count);
  }

  const paths: string[] = [];
  for (let index = 0; index < columns.length - 1; index += 1) {
    const left = columns[index];
    const right = columns[index + 1];
    if (!left || !right) continue;
    const sameSide = left.side === right.side;
    const intoFinal = left.side === "winners" && right.side === "grand";
    if (!sameSide && !intoFinal) continue;
    if (left.side === "losers" && right.side === "losers") {
      right.matches.forEach((_, matchIndex) => {
        const target = left.matches.length === right.matches.length ? matchIndex : Math.floor(matchIndex / 2);
        const y1 = yOf(matchIndex, right.matches.length);
        const y2 = yOf(target, left.matches.length);
        const x1 = xs[index + 1] ?? 0;
        const x2 = (xs[index] ?? 0) + MATCH_W;
        const mid = (x1 + x2) / 2;
        paths.push(`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`);
      });
    } else {
      left.matches.forEach((_, matchIndex) => {
        const target = right.matches.length === left.matches.length ? matchIndex : Math.floor(matchIndex / 2);
        const y1 = yOf(matchIndex, left.matches.length);
        const y2 = yOf(target, right.matches.length);
        const x1 = (xs[index] ?? 0) + MATCH_W;
        const x2 = xs[index + 1] ?? 0;
        const mid = (x1 + x2) / 2;
        paths.push(`M ${x1} ${y1} H ${mid} V ${y2} H ${x2}`);
      });
    }
  }

  return (
    <div className="flex h-full min-h-0 w-full min-w-0 flex-col">
      {controls ? <div className="mb-2 flex items-center gap-2">
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-line bg-card text-lg font-semibold"
          aria-label="Alejar"
          onClick={() => {
            adjusted.current = true;
            setZoom((value) => Math.max(0.35, Math.round((value - 0.05) * 100) / 100));
          }}
        >
          −
        </button>
        <span className="min-w-14 text-center text-sm font-semibold tabular">{Math.round(zoom * 100)}%</span>
        <button
          type="button"
          className="grid size-10 place-items-center rounded-full border border-line bg-card text-lg font-semibold"
          aria-label="Acercar"
          onClick={() => {
            adjusted.current = true;
            setZoom((value) => Math.min(1.4, Math.round((value + 0.05) * 100) / 100));
          }}
        >
          +
        </button>
        <button
          type="button"
          className="rounded-full border border-line bg-card px-3 py-2 text-sm font-semibold"
          onClick={() => {
            adjusted.current = false;
            const node = frameRef.current;
            if (!node) return;
            const next = Math.min(node.clientWidth / canvasW, node.clientHeight / canvasH, 1.05);
            setZoom(Math.max(0.35, Math.round(next * 100) / 100));
          }}
        >
          Ajustar
        </button>
        <p className="text-sm text-muted">Perdedores a la izquierda, ganadores a la derecha.</p>
      </div> : null}
      <div ref={frameRef} className="min-h-0 w-full min-w-0 flex-1 overflow-auto rounded-3xl border border-line bg-card/40">
        <div style={{ width: canvasW * zoom, height: canvasH * zoom }}>
          <div className="relative" style={{ width: canvasW, height: canvasH, transform: `scale(${zoom})`, transformOrigin: "top left" }}>
            <svg className="absolute inset-0 text-line" width={canvasW} height={canvasH} aria-hidden>
              {paths.map((d, pathIndex) => (
                <path key={`${pathIndex}-${d}`} d={d} fill="none" stroke="currentColor" strokeWidth="1.5" />
              ))}
            </svg>
            {columns.map((column, columnIndex) => (
              <div key={column.key} className="absolute overflow-hidden" style={{ left: xs[columnIndex], top: PAD, width: MATCH_W }}>
                <p className="truncate font-display text-sm font-semibold leading-tight">{column.title.replace("Ganadores ", "").replace("Final de ganadores", "Final gan.")}</p>
                {column.subtitle ? <p className="truncate text-[10px] leading-tight text-muted">{column.subtitle}</p> : null}
              </div>
            ))}
            {columns.map((column, columnIndex) =>
              column.matches.map((match, matchIndex) => (
                <Link
                  key={match.matchKey}
                  href={match.href}
                  className={cx(
                    "absolute flex flex-col justify-center rounded-lg border bg-card px-1.5 py-1",
                    match.status === "live" && "border-felt ring-2 ring-felt/40",
                    match.status === "ready" && "border-gold/60",
                    match.status === "done" && "border-line",
                    match.status === "bye" && "border-dashed border-line bg-surface",
                    match.status === "pending" && "border-line",
                  )}
                  style={{
                    left: xs[columnIndex],
                    top: yOf(matchIndex, column.matches.length) - MATCH_H / 2,
                    width: MATCH_W,
                    height: MATCH_H,
                  }}
                >
                  <span className="flex items-center justify-between gap-1 text-[10px] font-semibold uppercase tracking-wide text-muted">
                    <span className="truncate">{match.label}</span>
                    {match.status === "live" && match.timer ? (
                      <LiveClock elapsedMs={match.timer.elapsedMs} running={match.timer.running} className="text-[11px] text-felt" />
                    ) : null}
                  </span>
                  {match.players.map((player, playerIndex) => (
                    <span key={playerIndex} className="flex items-baseline justify-between gap-1">
                      <span className={cx("truncate text-[13px]", player.winner && "font-semibold text-felt", (player.bye || player.pending) && "italic text-muted")}>
                        {player.name}
                      </span>
                      <span className={cx("font-display text-sm tabular", player.winner && "text-felt")}>{player.score ?? ""}</span>
                    </span>
                  ))}
                </Link>
              )),
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
