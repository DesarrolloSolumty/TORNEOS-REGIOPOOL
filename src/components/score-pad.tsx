"use client";

import { useState, useTransition } from "react";
import { saveResultAction } from "@/app/actions";
import { cx } from "@/lib/cx";

export function ScorePad({
  tournamentId,
  matchKey,
  raceTo,
  players,
  initialScores,
  initialWinner,
  tableNumber,
  canChangeWinner,
  lockReason,
  done,
}: {
  tournamentId: string;
  matchKey: string;
  raceTo: number;
  players: [{ id: string; name: string }, { id: string; name: string }];
  initialScores: [number, number];
  initialWinner: string | null;
  tableNumber: string;
  canChangeWinner: boolean;
  lockReason?: string;
  done: boolean;
}) {
  const [scores, setScores] = useState<[number, number]>(initialScores);
  const [winnerId, setWinnerId] = useState<string | null>(initialWinner);
  const [mesa, setMesa] = useState(tableNumber);
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(true);
  const [pending, start] = useTransition();

  function setScore(index: 0 | 1, value: number) {
    const next: [number, number] = [...scores];
    next[index] = Math.max(0, Math.min(99, value));
    setScores(next);
    const reached = next.map((score) => score >= raceTo);
    if (reached[0] && !reached[1]) setWinnerId(players[0].id);
    else if (reached[1] && !reached[0]) setWinnerId(players[1].id);
    else if (reached[0] && reached[1] && next[0] !== next[1]) setWinnerId(next[0] > next[1] ? players[0].id : players[1].id);
  }

  function choose(id: string) {
    if (done && !canChangeWinner && id !== initialWinner) return;
    setWinnerId(id);
  }

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        if (pending) return;
        if (!winnerId) {
          setOk(false);
          setMessage("Elige al ganador. Si no llegaron a la carrera, márcalo como WO.");
          return;
        }
        setMessage(null);
        start(async () => {
          const result = await saveResultAction({
            tournamentId,
            matchKey,
            winnerId,
            score0: scores[0],
            score1: scores[1],
            tableNumber: mesa,
          });
          setOk(result.ok);
          setMessage(result.ok ? result.message ?? "Resultado guardado." : result.message);
        });
      }}
    >
      <div className="grid gap-4 md:grid-cols-2">
        {players.map((player, index) => {
          const side = index as 0 | 1;
          const selected = winnerId === player.id;
          return (
            <div key={player.id} className={cx("rounded-3xl border bg-card p-4", selected ? "border-felt ring-2 ring-felt/30" : "border-line")}>
              <p className="font-display text-2xl font-semibold">{player.name}</p>
              <div className="mt-4 flex items-center justify-center gap-3">
                <button type="button" className="grid size-14 place-items-center rounded-full border border-line text-2xl" onClick={() => setScore(side, scores[side] - 1)} aria-label={`Restar a ${player.name}`}>
                  −
                </button>
                <input
                  className="w-20 bg-transparent text-center font-display text-6xl tabular outline-none"
                  inputMode="numeric"
                  value={scores[side]}
                  onChange={(event) => setScore(side, Number(event.target.value.replace(/\D/g, "") || 0))}
                  aria-label={`Marcador de ${player.name}`}
                />
                <button type="button" className="grid size-14 place-items-center rounded-full bg-felt text-2xl text-white" onClick={() => setScore(side, scores[side] + 1)} aria-label={`Sumar a ${player.name}`}>
                  +
                </button>
              </div>
              <button
                type="button"
                className="mt-4 w-full rounded-full border border-line px-3 py-2 text-sm font-semibold"
                onClick={() => choose(player.id)}
              >
                {selected ? "Ganador" : scores[side] >= raceTo ? "Llegó a la carrera" : "Gana por WO"}
              </button>
            </div>
          );
        })}
      </div>
      <label className="block text-sm font-semibold">
        Mesa
        <input className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 font-normal" value={mesa} onChange={(event) => setMesa(event.target.value)} placeholder="1" />
      </label>
      {done && !canChangeWinner ? <p className="text-sm text-gold">{lockReason} Sí puedes corregir el marcador si el ganador sigue siendo el mismo.</p> : null}
      {message ? <p className={cx("text-sm font-semibold", ok ? "text-felt" : "text-danger")}>{message}</p> : null}
      <button type="submit" disabled={pending} className="rounded-full bg-felt px-5 py-3 font-semibold text-white hover:bg-felt-dark disabled:opacity-60">
        {pending ? "Guardando resultado..." : done ? "Guardar corrección" : "Guardar resultado"}
      </button>
    </form>
  );
}
