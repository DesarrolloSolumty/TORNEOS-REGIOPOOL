"use client";

import Link from "next/link";
import { useState } from "react";
import { BracketBoard } from "@/components/bracket-board";
import { MatchLegend } from "@/components/match-legend";
import { cx } from "@/lib/cx";
import type { MatchCardView, RoundView } from "@/lib/view";

type GroupView = { code: string; matches: MatchCardView[]; first: string | null; second: string | null };

function tone(status: MatchCardView["status"]) {
  if (status === "live") return "rp-match rp-match-live";
  if (status === "ready") return "rp-match rp-match-ready";
  if (status === "done" || status === "bye") return "rp-match rp-match-done";
  return "rp-match rp-match-wait";
}

function MiniMatch({ match, title, accent }: { match: MatchCardView; title: string; accent?: "felt" | "gold" | "muted" }) {
  const done = match.status === "done" || match.status === "bye";
  return (
    <Link href={match.href} className={cx("block rounded-2xl px-3 py-2", tone(match.status))}>
      <p className={cx("text-[11px] font-semibold uppercase tracking-wide", accent === "felt" ? "text-felt" : accent === "gold" ? "text-gold" : "text-muted")}>
        {title}
        {match.status === "live" && match.tableNumber ? ` · Mesa ${match.tableNumber}` : ""}
      </p>
      {match.players.map((player, index) => (
        <p
          key={index}
          className={cx(
            "flex justify-between gap-2 rounded-md px-1 text-sm",
            done && player.winner && "rp-winner-row",
            done && !player.winner && "rp-loser-row",
          )}
        >
          <span className="truncate">
            {player.name}
            {done && player.winner ? " ✓" : ""}
          </span>
          <span className="tabular">{player.score ?? ""}</span>
        </p>
      ))}
    </Link>
  );
}

export function GroupCard({ group, compact = false }: { group: GroupView; compact?: boolean }) {
  const live = group.matches.some((match) => match.status === "live");
  const finished = group.matches.every((match) => match.status === "done" || match.status === "bye");
  const byStep = (step: string) => group.matches.find((match) => match.matchKey.endsWith(`-${step}`));
  const a1 = byStep("M1");
  const a2 = byStep("M2");
  const winners = byStep("M3");
  const losers = byStep("M4");
  const decisive = byStep("M5");

  return (
    <article className="rounded-3xl border border-line bg-card/70 p-3">
      <header className="mb-2 flex flex-wrap items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 whitespace-nowrap font-display text-2xl font-semibold">
          Grupo {group.code}
          {live ? <span className="rp-pulse size-2.5 rounded-full bg-felt" aria-label="Hay partido en mesa" /> : null}
        </h2>
        <div className="flex flex-wrap justify-end gap-1">
          <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", group.first ? "bg-felt text-white" : "text-muted")}>
            {group.first ? `1° ${group.first}` : "1° —"}
          </span>
          <span className={cx("rounded-full px-2 py-0.5 text-xs font-semibold", group.second ? "bg-ok-soft text-felt" : "text-muted")}>
            {group.second ? `2° ${group.second}` : "2° —"}
          </span>
        </div>
      </header>
      <div className={cx("grid gap-2", compact ? "grid-cols-3" : "md:grid-cols-3", finished && "opacity-80")}>
        <div className="grid gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Apertura</p>
          {a1 ? <MiniMatch match={a1} title="A1" /> : null}
          {a2 ? <MiniMatch match={a2} title="A2" /> : null}
        </div>
        <div className="grid gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Cruces</p>
          {winners ? <MiniMatch match={winners} title="Ganadores · pasa 1°" accent="felt" /> : null}
          {losers ? <MiniMatch match={losers} title="Perdedores · sale quien pierda" accent="muted" /> : null}
        </div>
        <div className="flex flex-col justify-center gap-2">
          <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">Decisivo</p>
          {decisive ? <MiniMatch match={decisive} title="Pasa 2°" accent={decisive.status === "ready" ? "gold" : undefined} /> : null}
        </div>
      </div>
    </article>
  );
}

export function GroupsBoard({
  groups,
  knockout,
  zoom = 0.7,
  initialTab = "grupos",
}: {
  groups: GroupView[];
  knockout: RoundView[];
  zoom?: number;
  initialTab?: "grupos" | "llave";
}) {
  const [tab, setTab] = useState<"grupos" | "llave">(initialTab);
  const groupsLive = groups.some((group) => group.matches.some((match) => match.status === "live"));
  const knockoutLive = knockout.some((round) => round.matches.some((match) => match.status === "live"));

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="inline-flex rounded-full border border-line bg-card p-1">
          {(
            [
              ["grupos", "Grupos", groupsLive],
              ["llave", "Eliminación directa", knockoutLive],
            ] as const
          ).map(([key, label, live]) => (
            <button
              key={key}
              type="button"
              onClick={() => setTab(key)}
              className={cx("inline-flex items-center gap-2 rounded-full px-4 py-2 text-sm font-semibold", tab === key ? "bg-felt text-white" : "text-ink")}
            >
              {label}
              {live ? <span className={cx("rp-pulse size-2 rounded-full", tab === key ? "bg-white" : "bg-felt")} /> : null}
            </button>
          ))}
        </div>
        <MatchLegend />
      </div>
      {tab === "grupos" ? (
        <section className="grid gap-4 xl:grid-cols-2">
          {groups.map((group) => (
            <GroupCard key={group.code} group={group} />
          ))}
        </section>
      ) : (
        <BracketBoard rounds={knockout} initialZoom={zoom} />
      )}
    </div>
  );
}
