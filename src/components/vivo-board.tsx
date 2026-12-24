"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";

type MatchRow = {
  key: string;
  label: string;
  round: string;
  mesa: string | null;
  raceTo: number;
  score0: number | null;
  score1: number | null;
  name0: string;
  name1: string;
};

type Standing = { name: string; label: string };

const TABS = [
  ["curso", "En curso"],
  ["siguientes", "Siguientes"],
  ["cuadro", "Cuadro"],
  ["jugados", "Jugados"],
] as const;

export function VivoBoard({
  tournamentId,
  revision,
  title,
  status,
  race,
  live,
  ready,
  done,
  rounds,
  standings,
}: {
  tournamentId: string;
  revision: number;
  title: string;
  status: string;
  race: string;
  live: MatchRow[];
  ready: MatchRow[];
  done: MatchRow[];
  rounds: { title: string; note?: string; matches: MatchRow[] }[];
  standings: Standing[];
}) {
  const router = useRouter();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("curso");
  const [round, setRound] = useState(0);

  useEffect(() => {
    let current = revision;
    const timer = setInterval(async () => {
      try {
        const response = await fetch(`/api/torneos/${tournamentId}/revision`, { cache: "no-store" });
        if (!response.ok) return;
        const body = (await response.json()) as { revision: number };
        if (body.revision !== current) {
          current = body.revision;
          router.refresh();
        }
      } catch {
        // Se reintenta.
      }
    }, 3000);
    return () => clearInterval(timer);
  }, [revision, router, tournamentId]);

  const shown = rounds[round];

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 py-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-felt">{status}</p>
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-1 text-muted">{race}</p>
      <div className="mt-4 grid grid-cols-4 gap-1 rounded-full border border-line bg-card p-1">
        {TABS.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => setTab(id)}
            className={`rounded-full px-1 py-2 text-xs font-semibold ${tab === id ? "bg-felt text-white" : "text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "curso" ? <MatchList rows={live} empty="Nadie en mesa." showScore /> : null}
      {tab === "siguientes" ? <MatchList rows={ready} empty="No hay partidos listos." /> : null}
      {tab === "jugados" ? (
        <div className="mt-4 space-y-4">
          <MatchList rows={done} empty="Todavía no hay resultados." showScore />
          <section>
            <h2 className="font-display text-xl font-semibold">Posiciones</h2>
            {standings.length === 0 ? <p className="mt-2 text-muted">Nadie ha salido todavía.</p> : null}
            <ul className="mt-2 space-y-1">
              {standings.map((row) => (
                <li key={`${row.label}-${row.name}`} className="flex justify-between rounded-2xl border border-line bg-card px-3 py-2 text-sm">
                  <span>{row.name}</span>
                  <span className="font-semibold text-felt">{row.label}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>
      ) : null}
      {tab === "cuadro" ? (
        <div className="mt-4">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {rounds.map((item, index) => (
              <button
                key={item.title}
                type="button"
                onClick={() => setRound(index)}
                className={`shrink-0 rounded-full px-3 py-1.5 text-sm font-semibold ${round === index ? "bg-felt text-white" : "border border-line"}`}
              >
                {item.title}
              </button>
            ))}
          </div>
          {shown?.note ? <p className="mt-3 text-sm font-semibold text-felt">{shown.note}</p> : null}
          {shown ? <MatchList rows={shown.matches} empty="Sin partidos." showScore /> : null}
        </div>
      ) : null}
    </main>
  );
}

function MatchList({ rows, empty, showScore = false }: { rows: MatchRow[]; empty: string; showScore?: boolean }) {
  if (rows.length === 0) return <p className="mt-4 text-muted">{empty}</p>;
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((row) => (
        <li key={row.key} className="rounded-3xl border border-line bg-card p-4">
          <div className="flex items-baseline justify-between gap-2">
            <p className="font-display text-xl font-semibold">{row.label}</p>
            <p className="text-sm text-muted">{row.mesa ? `${row.round} · Mesa ${row.mesa}` : row.round}</p>
          </div>
          <p className="mt-2 flex justify-between gap-3">
            <span>{row.name0}</span>
            {showScore ? <span className="font-display text-2xl tabular">{row.score0 ?? "–"}</span> : null}
          </p>
          <p className="flex justify-between gap-3">
            <span>{row.name1}</span>
            {showScore ? <span className="font-display text-2xl tabular">{row.score1 ?? "–"}</span> : null}
          </p>
          <p className="mt-2 text-xs text-muted">Carrera a {row.raceTo}</p>
        </li>
      ))}
    </ul>
  );
}
