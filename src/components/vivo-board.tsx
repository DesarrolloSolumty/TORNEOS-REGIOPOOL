"use client";

import { useEffect, useState, useSyncExternalStore } from "react";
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
  status?: string;
  winner0?: boolean;
  winner1?: boolean;
};

type Standing = { name: string; label: string };

const DOUBLE_TABS = [
  ["curso", "En curso"],
  ["siguientes", "Siguientes"],
  ["cuadro", "Cuadro"],
  ["jugados", "Jugados"],
] as const;

const GROUP_TABS = [
  ["curso", "En curso"],
  ["siguientes", "Siguientes"],
  ["grupos", "Grupos"],
  ["llave", "Llave"],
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
  format = "double_elimination",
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
  format?: string;
}) {
  const router = useRouter();
  const tabs = format === "groups_knockout" ? GROUP_TABS : DOUBLE_TABS;
  const [tab, setTab] = useState<string>("curso");
  const [round, setRound] = useState(0);
  const highlight = useSyncExternalStore(
    (onChange) => {
      window.addEventListener("rpt-vivo-nombre", onChange);
      return () => window.removeEventListener("rpt-vivo-nombre", onChange);
    },
    () => {
      try {
        return window.localStorage.getItem("rpt-vivo-nombre") ?? "";
      } catch {
        return "";
      }
    },
    () => "",
  );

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

  const groupRounds = rounds.filter((item) => item.title.startsWith("Grupo "));
  const keyRounds = rounds.filter((item) => !item.title.startsWith("Grupo "));
  const bracketRounds = tab === "grupos" ? groupRounds : tab === "llave" ? keyRounds : rounds;
  const shown = bracketRounds[Math.min(round, Math.max(bracketRounds.length - 1, 0))];
  const needle = highlight.trim().toLocaleLowerCase("es-MX");

  return (
    <main className="mx-auto min-h-dvh max-w-lg px-4 py-5">
      <p className="text-sm font-semibold uppercase tracking-wide text-felt">{status}</p>
      <h1 className="font-display text-3xl font-semibold">{title}</h1>
      <p className="mt-1 text-muted">{race}</p>
      <label className="mt-3 block text-sm font-semibold">
        Resaltar mi nombre
        <input
          className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-2 font-normal"
          value={highlight}
          placeholder="Escribe tu nombre"
          onChange={(event) => {
            const value = event.target.value;
            try {
              window.localStorage.setItem("rpt-vivo-nombre", value);
            } catch {
              // El celular puede bloquear el almacenamiento.
            }
            window.dispatchEvent(new Event("rpt-vivo-nombre"));
          }}
        />
      </label>
      <div className="mt-4 flex flex-wrap gap-1 rounded-3xl border border-line bg-card p-1">
        {tabs.map(([id, label]) => (
          <button
            key={id}
            type="button"
            onClick={() => {
              setTab(id);
              setRound(0);
            }}
            className={`rounded-full px-3 py-2 text-xs font-semibold ${tab === id ? "bg-felt text-white" : "text-ink"}`}
          >
            {label}
          </button>
        ))}
      </div>

      {tab === "curso" ? <MatchList rows={live} empty="Nadie en mesa." showScore highlight={needle} /> : null}
      {tab === "siguientes" ? <MatchList rows={ready} empty="No hay partidos listos." highlight={needle} /> : null}
      {tab === "jugados" ? (
        <div className="mt-4 space-y-4">
          <MatchList rows={done} empty="Todavía no hay resultados." showScore highlight={needle} />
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
      {tab === "cuadro" || tab === "grupos" || tab === "llave" ? (
        <div className="mt-4">
          <div className="flex gap-2 overflow-x-auto pb-2">
            {bracketRounds.map((item, index) => (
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
          {shown ? <MatchList rows={shown.matches} empty="Sin partidos." showScore highlight={needle} /> : null}
        </div>
      ) : null}
    </main>
  );
}

function MatchList({
  rows,
  empty,
  showScore = false,
  highlight = "",
}: {
  rows: MatchRow[];
  empty: string;
  showScore?: boolean;
  highlight?: string;
}) {
  if (rows.length === 0) return <p className="mt-4 text-muted">{empty}</p>;
  return (
    <ul className="mt-4 space-y-3">
      {rows.map((row) => {
        const status = row.status ?? (row.mesa ? "live" : "ready");
        const tone =
          status === "live" ? "rp-match-live" : status === "ready" ? "rp-match-ready" : status === "done" ? "rp-match-done" : "rp-match-wait";
        const mine =
          highlight &&
          (row.name0.toLocaleLowerCase("es-MX").includes(highlight) || row.name1.toLocaleLowerCase("es-MX").includes(highlight));
        return (
          <li key={row.key} className={`rp-match rounded-3xl p-4 ${tone} ${mine ? "ring-2 ring-felt/50" : ""}`}>
            <div className="flex items-baseline justify-between gap-2">
              <p className="font-display text-xl font-semibold">{row.label}</p>
              <p className="text-sm text-muted">{row.mesa ? `${row.round} · Mesa ${row.mesa}` : row.round}</p>
            </div>
            <p className={`mt-2 flex justify-between gap-3 rounded-lg px-1 ${row.winner0 ? "rp-winner-row" : row.status === "done" ? "rp-loser-row" : ""}`}>
              <span>
                {row.name0}
                {row.winner0 ? " ✓" : ""}
              </span>
              {showScore ? <span className="font-display text-2xl tabular">{row.score0 ?? "–"}</span> : null}
            </p>
            <p className={`flex justify-between gap-3 rounded-lg px-1 ${row.winner1 ? "rp-winner-row" : row.status === "done" ? "rp-loser-row" : ""}`}>
              <span>
                {row.name1}
                {row.winner1 ? " ✓" : ""}
              </span>
              {showScore ? <span className="font-display text-2xl tabular">{row.score1 ?? "–"}</span> : null}
            </p>
            <p className="mt-2 text-xs text-muted">Carrera a {row.raceTo}</p>
          </li>
        );
      })}
    </ul>
  );
}
