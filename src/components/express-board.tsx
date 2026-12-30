"use client";

import { useState, useTransition } from "react";
import { saveResultAction, undoExpressAction } from "@/app/actions";
import { TableActions } from "@/components/table-actions";
import { ToleranceClock } from "@/components/tolerance-clock";
import { inferExpressWinner } from "@/lib/express";
import type { MatchCardView } from "@/lib/view";

function ScoreEntry({
  tournamentId,
  match,
  raceTo,
  onClose,
}: {
  tournamentId: string;
  match: MatchCardView;
  raceTo: number;
  onClose: () => void;
}) {
  const [score0, setScore0] = useState(match.score0 ?? 0);
  const [score1, setScore1] = useState(match.score1 ?? 0);
  const [wo, setWo] = useState<0 | 1 | null>(null);
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();
  const left = match.players[0];
  const right = match.players[1];
  let winner: string | null = null;
  if (wo != null) winner = wo === 0 ? left.id ?? null : right.id ?? null;
  else {
    try {
      if (left.id && right.id) winner = inferExpressWinner(score0, score1, raceTo, [left.id, right.id]);
    } catch {
      winner = null;
    }
  }

  return (
    <div className="fixed inset-0 z-40 grid place-items-end bg-ink/40 p-3 sm:place-items-center">
      <form
        className="w-full max-w-md rounded-3xl border border-line bg-card p-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!winner || !left.id || !right.id) {
            setMessage("El marcador tiene que dejar un solo ganador.");
            return;
          }
          start(async () => {
            const result = await saveResultAction({
              tournamentId,
              matchKey: match.matchKey,
              winnerId: winner,
              score0: wo === 0 ? raceTo : wo === 1 ? 0 : score0,
              score1: wo === 1 ? raceTo : wo === 0 ? 0 : score1,
              tableNumber: match.tableNumber ?? "",
            });
            if (result.ok) onClose();
            else setMessage(result.message ?? "No se pudo guardar.");
          });
        }}
      >
        <h2 className="font-display text-2xl font-semibold">Capturar resultado</h2>
        <p className="text-sm text-muted">Carrera a {raceTo}. El ganador se marca solo.</p>
        {[
          [left?.name ?? "Jugador", score0, setScore0, 0],
          [right?.name ?? "Jugador", score1, setScore1, 1],
        ].map(([name, score, setScore, side]) => (
          <div key={String(side)} className={`mt-3 rounded-2xl border px-3 py-3 ${winner && winner === (side === 0 ? left.id : right.id) ? "border-felt bg-ok-soft" : "border-line"}`}>
            <p className="font-semibold">{String(name)}</p>
            <div className="mt-2 flex items-center gap-2">
              <button type="button" className="size-12 rounded-full border border-line text-2xl" onClick={() => (setScore as (value: number) => void)(Math.max(0, Number(score) - 1))}>
                −
              </button>
              <input
                className="w-20 rounded-xl border border-line bg-paper px-2 py-2 text-center font-display text-3xl"
                type="number"
                min={0}
                max={99}
                value={Number(score)}
                onChange={(event) => (setScore as (value: number) => void)(Number(event.target.value))}
              />
              <button type="button" className="size-12 rounded-full border border-line text-2xl" onClick={() => (setScore as (value: number) => void)(Number(score) + 1)}>
                +
              </button>
              <button type="button" className="ml-auto rounded-full border border-line px-3 py-2 text-sm font-semibold" onClick={() => setWo(side as 0 | 1)}>
                WO
              </button>
            </div>
          </div>
        ))}
        {message ? <p className="mt-2 text-sm font-semibold text-danger">{message}</p> : null}
        <div className="mt-4 flex gap-2">
          <button type="button" className="rounded-full border border-line px-4 py-3 font-semibold" onClick={onClose}>
            Cancelar
          </button>
          <button type="submit" disabled={pending} className="flex-1 rounded-full bg-felt px-4 py-3 font-semibold text-white disabled:opacity-60">
            {pending ? "Guardando resultado..." : "Guardar resultado"}
          </button>
        </div>
      </form>
    </div>
  );
}

export function ExpressBoard({
  tournamentId,
  live,
  ready,
  raceFor,
  toleranceMin,
  canUndo,
}: {
  tournamentId: string;
  live: MatchCardView[];
  ready: MatchCardView[];
  raceFor: Record<string, number>;
  toleranceMin: number;
  canUndo: boolean;
}) {
  const [open, setOpen] = useState<string | null>(null);
  const current = live.find((match) => match.matchKey === open);
  return (
    <div className="space-y-5">
      <div className="grid gap-3 lg:grid-cols-2">
        {live.length ? (
          live.map((match) => (
            <article key={match.matchKey} className="rp-match rp-match-live rounded-3xl border border-line bg-card p-4">
              <p className="text-xs font-semibold uppercase tracking-wide text-felt">Mesa {match.tableNumber}</p>
              <p className="mt-1 font-display text-3xl font-semibold">{match.players[0]?.name ?? "—"}</p>
              <p className="font-display text-3xl font-semibold">{match.players[1]?.name ?? "—"}</p>
              <div className="mt-2">
                <ToleranceClock tableAssignedAt={match.tableAssignedAt} minutes={toleranceMin} score0={match.score0} score1={match.score1} live />
              </div>
              <div className="mt-3 flex flex-wrap gap-2">
                <TableActions tournamentId={tournamentId} matchKey={match.matchKey} />
              </div>
              <button type="button" className="mt-3 w-full rounded-2xl bg-felt px-4 py-4 font-display text-2xl font-semibold text-white" onClick={() => setOpen(match.matchKey)}>
                Capturar resultado
              </button>
            </article>
          ))
        ) : (
          <p className="text-muted">No hay mesas en juego.</p>
        )}
      </div>
      <section>
        <h2 className="font-display text-2xl font-semibold">Siguientes en fila</h2>
        <ol className="mt-2 space-y-1">
          {ready.length ? ready.map((match, index) => (
            <li key={match.matchKey} className="rounded-2xl border border-line bg-card px-3 py-2">
              #{index + 1} · {match.players[0]?.name ?? "Por definir"} vs {match.players[1]?.name ?? "Por definir"}
            </li>
          )) : <li className="text-muted">Nadie en fila.</li>}
        </ol>
      </section>
      {canUndo ? (
        <form action={undoExpressAction}>
          <input type="hidden" name="tournamentId" value={tournamentId} />
          <button type="submit" className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
            Deshacer último resultado
          </button>
        </form>
      ) : null}
      {current ? (
        <ScoreEntry tournamentId={tournamentId} match={current} raceTo={raceFor[current.matchKey] ?? 5} onClose={() => setOpen(null)} />
      ) : null}
    </div>
  );
}
