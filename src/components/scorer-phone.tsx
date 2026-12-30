"use client";

import { useEffect, useRef, useState } from "react";
import { LiveClock } from "@/components/live-clock";

type State = {
  label: string;
  mesa: string | null;
  raceTo: number;
  status: string;
  score0: number;
  score1: number;
  name0: string;
  name1: string;
  ready: boolean;
  elapsedMs: number;
  running: boolean;
};

type Job = { action: "bump"; slot: 0 | 1; delta: 1 | -1 } | { action: "start" } | { action: "finish" };

export function ScorerPhone({ token, initial }: { token: string; initial: State }) {
  const [state, setState] = useState(initial);
  const [error, setError] = useState<string | null>(null);
  const [confirm, setConfirm] = useState(false);
  const [saving, setSaving] = useState(false);
  const confirmed = useRef(initial);
  const queue = useRef<Job[]>([]);
  const busy = useRef(false);
  const stateRef = useRef(initial);

  function show(next: State) {
    stateRef.current = next;
    setState(next);
  }

  useEffect(() => {
    const timer = setInterval(async () => {
      if (busy.current || queue.current.length > 0) return;
      try {
        const response = await fetch(`/api/marcador/${token}`, { cache: "no-store" });
        if (!response.ok || busy.current || queue.current.length > 0) return;
        const data = (await response.json()) as State;
        confirmed.current = data;
        show(data);
      } catch {
        // Se reintenta.
      }
    }, 2000);
    return () => clearInterval(timer);
  }, [token]);

  async function flush() {
    if (busy.current) return;
    busy.current = true;
    while (queue.current.length > 0) {
      const job = queue.current.shift();
      if (!job) break;
      try {
        const response = await fetch(`/api/marcador/${token}`, {
          method: "POST",
          headers: { "content-type": "application/json" },
          body: JSON.stringify(job),
        });
        const data = (await response.json()) as State & { error?: string };
        if (!response.ok) throw new Error(data.error ?? "No se pudo anotar.");
        confirmed.current = data;
        if (queue.current.length === 0) show(data);
      } catch (caught) {
        queue.current = [];
        show(confirmed.current);
        setError(caught instanceof Error ? caught.message : "No se pudo guardar. Se regresó el marcador.");
        break;
      }
    }
    busy.current = false;
  }

  function bump(slot: 0 | 1, delta: 1 | -1) {
    const current = stateRef.current;
    if (current.status === "done" || !current.ready) return;
    const key = slot === 0 ? "score0" : "score1";
    const nextScore = Math.max(0, Math.min(current.raceTo, current[key] + delta));
    if (nextScore === current[key]) return;
    setError(null);
    show({ ...current, [key]: nextScore });
    queue.current.push({ action: "bump", slot, delta });
    void flush();
  }

  function start() {
    const current = stateRef.current;
    if (current.running || current.status === "done") return;
    setError(null);
    show({ ...current, running: true, status: "live" });
    queue.current.push({ action: "start" });
    void flush();
  }

  function finish() {
    if (saving) return;
    setSaving(true);
    queue.current.push({ action: "finish" });
    void flush().finally(() => {
      setSaving(false);
      setConfirm(false);
    });
  }

  const winner = state.score0 >= state.raceTo && state.score0 > state.score1 ? state.name0 : state.score1 >= state.raceTo && state.score1 > state.score0 ? state.name1 : null;
  const closed = state.status === "done" || !state.ready;

  return (
    <main className="mx-auto flex min-h-dvh max-w-lg flex-col gap-4 px-4 py-5">
      <header>
        <p className="text-sm font-semibold uppercase tracking-wide text-felt">{state.mesa ? `Mesa ${state.mesa}` : "Sin mesa"}</p>
        <h1 className="font-display text-4xl font-semibold">{state.label}</h1>
        <p className="text-lg text-muted">Carrera a {state.raceTo}</p>
      </header>
      <section className="rounded-3xl border border-line bg-card p-4">
        <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tiempo</p>
        <LiveClock elapsedMs={state.elapsedMs} running={state.running} className="text-5xl" />
        {state.status !== "done" && state.ready ? (
          <button type="button" disabled={state.running} onClick={start} className="mt-3 rounded-full bg-felt px-4 py-3 font-semibold text-white disabled:opacity-50">
            {state.running ? "Partida en curso" : "Iniciar partida"}
          </button>
        ) : null}
      </section>
      <div className="grid flex-1 grid-cols-2 gap-3">
        {[0, 1].map((slot) => {
          const name = slot === 0 ? state.name0 : state.name1;
          const score = slot === 0 ? state.score0 : state.score1;
          const side = slot as 0 | 1;
          return (
            <section key={slot} className="flex flex-col rounded-3xl border border-line bg-card p-3">
              <p className="min-h-14 font-display text-2xl font-semibold leading-tight">{name}</p>
              <p className="my-2 text-center font-display text-7xl tabular">{score}</p>
              <div className="mt-auto grid grid-cols-2 gap-2">
                <button type="button" disabled={closed} aria-label={`Restar a ${name}`} onClick={() => bump(side, -1)} className="rounded-2xl border border-line py-6 text-3xl font-semibold disabled:opacity-40">
                  −1
                </button>
                <button type="button" disabled={closed} aria-label={`Sumar a ${name}`} onClick={() => bump(side, 1)} className="rounded-2xl bg-felt py-6 text-3xl font-semibold text-white disabled:opacity-40">
                  +1
                </button>
              </div>
            </section>
          );
        })}
      </div>
      {error ? <p className="rounded-2xl bg-danger-soft px-3 py-2 text-sm text-danger">{error}</p> : null}
      {state.status === "done" ? <p className="text-center font-display text-2xl font-semibold text-felt">Partida terminada</p> : null}
      {confirm ? (
        <div className="grid gap-2">
          <p className="text-center text-lg">¿Terminar? Gana {winner}.</p>
          <button type="button" disabled={saving} onClick={finish} className="rounded-full bg-felt py-4 text-lg font-semibold text-white disabled:opacity-60">
            {saving ? "Guardando resultado..." : "Sí, terminar"}
          </button>
          <button type="button" disabled={saving} onClick={() => setConfirm(false)} className="rounded-full border border-line py-3 font-semibold disabled:opacity-60">
            Seguir jugando
          </button>
        </div>
      ) : (
        <button type="button" disabled={!winner || closed} onClick={() => setConfirm(true)} className="rounded-full border border-line py-4 text-lg font-semibold disabled:opacity-40">
          Terminar partida
        </button>
      )}
    </main>
  );
}
