"use client";

import Link from "next/link";
import { LiveClock } from "@/components/live-clock";
import { TableActions } from "@/components/table-actions";
import { ToleranceClock } from "@/components/tolerance-clock";
import { ShareMatch } from "@/components/share-match";
import { formatClock } from "@/lib/bracket/format";
import { cx } from "@/lib/cx";
import type { MatchCardView } from "@/lib/view";

function playerClass(winner: boolean, muted: boolean) {
  return cx("min-w-0 truncate", winner && "font-semibold text-felt", muted && "italic text-muted");
}

function matchTone(status: MatchCardView["status"]) {
  if (status === "live") return "rp-match-live";
  if (status === "ready") return "rp-match-ready";
  if (status === "done" || status === "bye") return "rp-match-done";
  return "rp-match-wait";
}

export function MatchCard({
  match,
  large = false,
  quiet = false,
  fitCell = false,
  onRepeat,
}: {
  match: MatchCardView;
  large?: boolean;
  quiet?: boolean;
  fitCell?: boolean;
  onRepeat?: () => void;
}) {
  const live = match.status === "live";
  return (
    <article
      className={cx(
        "rp-match flex h-full min-h-0 min-w-0 flex-col overflow-hidden rounded-3xl shadow-sm",
        matchTone(match.status),
        fitCell ? "p-2" : large ? "p-5 xl:p-6" : "p-4",
      )}
    >
      <div className="flex shrink-0 items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="truncate text-[10px] font-semibold uppercase tracking-wide text-felt">{match.columnLabel}</p>
          <h3 className={cx("truncate font-display font-semibold", fitCell ? "text-[clamp(1rem,2.4vh,1.7rem)]" : large ? "text-3xl" : "text-xl")}>{match.label}</h3>
          <ToleranceClock
            live={live}
            tableAssignedAt={match.tableAssignedAt}
            minutes={match.noShowToleranceMin}
            score0={match.score0}
            score1={match.score1}
          />
          {live && match.tableNumber ? (
            <p className="mt-1 inline-flex items-center gap-1.5 rounded-full bg-felt px-2.5 py-0.5 text-xs font-semibold text-white">
              <span className="rp-pulse size-1.5 rounded-full bg-white" />
              Mesa {match.tableNumber}
            </p>
          ) : match.tableNumber ? (
            <p className={cx("truncate text-muted", fitCell ? "text-xs" : large ? "text-lg" : "text-sm")}>Mesa {match.tableNumber}</p>
          ) : null}
        </div>
        {live && match.timer ? (
          <div className="shrink-0 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-felt">
              {match.timer.running ? "En curso" : "En pausa"}
            </p>
            <LiveClock
              elapsedMs={match.timer.elapsedMs}
              running={match.timer.running}
              className={fitCell ? "text-[clamp(1rem,3vh,2rem)] text-ink" : large ? "text-5xl text-ink xl:text-6xl" : "text-3xl text-ink"}
            />
          </div>
        ) : match.durationMs != null ? (
          <p className="font-display text-lg tabular text-muted">{formatClock(match.durationMs)}</p>
        ) : (
          <span className={cx("rounded-full px-2.5 py-1 text-xs font-semibold", match.status === "ready" ? "bg-warn-soft text-gold" : "text-muted")}>
            {match.status === "ready" ? "Siguiente" : "En espera"}
          </span>
        )}
      </div>
      <ul className={cx(fitCell ? "mt-1 space-y-0.5" : large ? "mt-4 space-y-3" : "mt-4 space-y-2")}>
        {match.players.map((player, index) => (
          <li
            key={index}
            className={cx(
              "flex items-baseline justify-between gap-3 rounded-xl px-2",
              (match.status === "done" || match.status === "bye") && player.winner && "rp-winner-row",
              (match.status === "done" || match.status === "bye") && !player.winner && "rp-loser-row",
            )}
          >
            <span className={cx(playerClass(player.winner, player.bye || player.pending), fitCell ? "font-display text-[clamp(1rem,2.8vh,2rem)]" : large ? "font-display text-4xl xl:text-5xl" : "font-display text-2xl")}>
              {player.name}
              {(match.status === "done" || match.status === "bye") && player.winner ? " ✓" : ""}
            </span>
            <span
              className={cx(
                "rounded-full px-2 font-display tabular",
                fitCell ? "text-[clamp(1.4rem,4.5vh,3rem)]" : large ? "text-6xl xl:text-7xl" : "text-4xl",
                player.winner && "bg-felt/15 text-felt",
              )}
            >
              {player.score == null ? "–" : player.score}
            </span>
          </li>
        ))}
      </ul>
      {live && !quiet ? <TableActions tournamentId={match.href.split("/")[2] ?? ""} matchKey={match.matchKey} /> : null}
      {quiet || fitCell ? null : (
        <Link href={match.href} className="mt-5 inline-flex w-fit rounded-full bg-felt px-4 py-2 text-sm font-semibold text-white hover:bg-felt-dark">
          Abrir partido
        </Link>
      )}
      {!quiet && !fitCell && (match.assignedNotified || match.preAlertNotified) ? (
        <p className="mt-2 text-xs text-muted">
          {match.assignedNotified ? "Aviso de mesa enviado." : ""}
          {match.assignedNotified && match.preAlertNotified ? " " : ""}
          {match.preAlertNotified ? "Pre-aviso enviado." : ""}
        </p>
      ) : null}
      {onRepeat && live ? (
        <button
          type="button"
          onClick={onRepeat}
          className="mt-1 w-fit rounded-full border border-line px-2.5 py-0.5 text-[11px] font-semibold text-felt"
        >
          Re-cantar
        </button>
      ) : null}
      {!quiet && !fitCell && match.scorerUrl && (match.status === "live" || match.status === "ready") ? (
        <ShareMatch
          url={match.scorerUrl}
          tournamentName={match.tournamentName}
          label={match.label}
          tableNumber={match.tableNumber}
          contacts={match.contacts}
        />
      ) : null}
    </article>
  );
}

export function DoneChip({ match }: { match: MatchCardView }) {
  const winner = match.players.find((player) => player.winner) ?? match.players[0];
  const loser = match.players.find((player) => player !== winner);
  return (
    <Link href={match.href} className="block rounded-2xl border border-line bg-card px-3 py-2.5 hover:border-felt/50">
      <span className="flex items-baseline justify-between gap-2">
        <span className="font-display text-sm font-semibold text-felt">{match.label}</span>
        <span className="font-display text-sm tabular text-muted">{match.durationMs != null ? formatClock(match.durationMs) : ""}</span>
      </span>
      <span className="mt-1 flex items-baseline justify-between gap-2">
        <span className="truncate font-display text-lg font-semibold">{winner?.name}</span>
        <span className="font-display text-2xl tabular text-felt">{winner?.score ?? "–"}</span>
      </span>
      <span className="flex items-baseline justify-between gap-2 text-muted">
        <span className="truncate text-sm">{loser?.name}</span>
        <span className="font-display text-lg tabular">{loser?.score ?? "–"}</span>
      </span>
    </Link>
  );
}

