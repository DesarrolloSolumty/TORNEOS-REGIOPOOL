"use client";

import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { DoneChip, MatchCard } from "@/components/match-cards";
import { qrIsOpen, subscribeQr } from "@/components/qr-overlay";
import type { MatchCardView, StandingView } from "@/lib/view";

function groupsOf(rows: StandingView[]) {
  const placed = rows.filter((row) => row.kind !== "active");
  const groups: { label: string; names: string[] }[] = [];
  for (const row of placed) {
    const last = groups[groups.length - 1];
    if (last && last.label === row.label) last.names.push(row.name);
    else groups.push({ label: row.label, names: [row.name] });
  }
  return groups;
}

export function TvWall({
  live,
  ready,
  done,
  byes,
  standings,
  onRepeat,
}: {
  live: MatchCardView[];
  ready: MatchCardView[];
  done: MatchCardView[];
  byes: number;
  standings: StandingView[];
  onRepeat?: (match: MatchCardView) => void;
}) {
  const frame = useRef<HTMLDivElement>(null);
  const [box, setBox] = useState({ w: 800, h: 420 });
  const [page, setPage] = useState(0);
  const groups = groupsOf(standings);
  const active = standings.filter((row) => row.kind === "active").length;
  const qrOpen = useSyncExternalStore(subscribeQr, qrIsOpen, () => false);

  useEffect(() => {
    const node = frame.current;
    if (!node) return;
    const measure = () => setBox({ w: node.clientWidth, h: node.clientHeight });
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(node);
    return () => observer.disconnect();
  }, []);

  const gap = 8;
  const minW = box.w > 1400 ? 360 : box.w < 900 ? 200 : 280;
  const minH = box.h < 420 ? 168 : 200;
  const maxCols = Math.min(4, Math.max(1, Math.floor((box.w + gap) / (minW + gap))));
  const maxRows = Math.max(1, Math.floor((box.h + gap) / (minH + gap)));
  const used = Math.min(Math.max(1, live.length), maxCols * maxRows);
  const cols = Math.min(maxCols, used);
  const rows = Math.min(maxRows, Math.max(1, Math.ceil(used / cols)));
  const pageSize = Math.max(1, cols * rows);
  const pages = Math.max(1, Math.ceil(live.length / pageSize));
  const current = page % pages;
  const visible = live.slice(current * pageSize, current * pageSize + pageSize);

  useEffect(() => {
    if (pages <= 1 || qrOpen) return;
    const timer = setInterval(() => setPage((value) => value + 1), 8000);
    return () => clearInterval(timer);
  }, [pages, qrOpen]);

  return (
    <div className="grid h-full min-h-0 min-w-0 grid-cols-[minmax(0,1fr)_minmax(11rem,17rem)] grid-rows-[minmax(0,1fr)_auto_auto] gap-2 overflow-hidden">
      <section data-section="curso" className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        <div className="flex items-baseline justify-between gap-2">
          <h2 className="font-display text-xl font-semibold sm:text-2xl">Mesas en vivo</h2>
          {pages > 1 ? (
            <p className="text-sm text-muted">
              {current + 1} / {pages}
            </p>
          ) : null}
        </div>
        <div ref={frame} className="mt-2 min-h-0 flex-1 overflow-hidden">
          {live.length === 0 ? (
            <p className="text-muted">Nadie en mesa.</p>
          ) : (
            <div
              className="grid h-full min-h-0"
              style={{
                gridTemplateColumns: `repeat(${cols}, minmax(0, 1fr))`,
                gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))`,
                gap,
              }}
            >
              {visible.map((match) => (
                <MatchCard key={match.matchKey} match={match} quiet fitCell onRepeat={onRepeat ? () => onRepeat(match) : undefined} />
              ))}
            </div>
          )}
        </div>
      </section>
      <section data-section="listos" className="flex min-h-0 min-w-0 flex-col overflow-hidden">
        <h2 className="font-display text-xl font-semibold">Siguientes en fila</h2>
        <div className="mt-2 min-h-0 flex-1 space-y-2 overflow-auto pr-1">
          {ready.length === 0 ? <p className="text-sm text-muted">Nadie en espera.</p> : null}
          {ready.map((match, index) => (
            <article key={match.matchKey} className="rp-match rp-match-ready rounded-2xl p-2">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <p className="truncate font-display text-lg font-semibold">{match.label}</p>
                  <p className="truncate text-sm">{match.players.map((player) => player.name).join(" · ")}</p>
                </div>
                <span className="shrink-0 rounded-full bg-warn-soft px-2 py-0.5 text-xs font-semibold text-gold">#{index + 1} en fila</span>
              </div>
            </article>
          ))}
        </div>
      </section>
      <section data-section="jugados" className="col-span-2 max-h-[26vh] min-h-0 overflow-auto">
        <div className="flex items-baseline justify-between">
          <h2 className="font-display text-lg font-semibold">Jugados</h2>
          <p className="text-xs text-muted">{byes} pases</p>
        </div>
        <div className="mt-1 grid grid-cols-2 gap-2 md:grid-cols-4 xl:grid-cols-6">
          {done.map((match) => (
            <DoneChip key={match.matchKey} match={match} />
          ))}
        </div>
      </section>
      <div data-section="pie" className="col-span-2 flex gap-2 overflow-x-auto">
        {groups.map((group) => (
          <p key={group.label} className="shrink-0 rounded-2xl border border-line bg-card px-3 py-1 text-sm">
            <span className="font-display font-semibold text-felt">{group.label}</span> {group.names.join(", ")}
          </p>
        ))}
        {active > 0 ? <p className="shrink-0 rounded-2xl border border-line bg-card px-3 py-1 text-sm text-muted">{active} siguen en el cuadro</p> : null}
      </div>
    </div>
  );
}
