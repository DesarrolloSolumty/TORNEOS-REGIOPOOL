"use client";

import { useState, useTransition } from "react";
import { saveExpressRosterAction, startTournamentAction } from "@/app/actions";
import { parseExpressNames } from "@/lib/express";

export function ExpressRoster({
  tournamentId,
  size,
  initial,
  draft,
}: {
  tournamentId: string;
  size: number;
  initial: string[];
  draft: boolean;
}) {
  const [names, setNames] = useState(initial);
  const [paste, setPaste] = useState("");
  const [message, setMessage] = useState("");
  const [pending, start] = useTransition();

  return (
    <div className="space-y-4">
      {draft ? (
        <label className="block text-sm font-semibold">
          Pegar nombres, uno por línea
          <textarea
            className="mt-1 min-h-24 w-full rounded-xl border border-line bg-card px-3 py-2 font-normal"
            value={paste}
            onChange={(event) => setPaste(event.target.value)}
            placeholder={"Ana\nLuis\nMarta"}
          />
          <button
            type="button"
            className="mt-2 rounded-full border border-line px-4 py-2 text-sm font-semibold"
            onClick={() => {
              try {
                setNames(parseExpressNames(paste, size));
                setMessage("");
              } catch (error) {
                setMessage(error instanceof Error ? error.message : "No se pudo leer la lista.");
              }
            }}
          >
            Llenar la lista
          </button>
        </label>
      ) : null}
      <form
        className="space-y-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          start(async () => {
            const result = await saveExpressRosterAction({ ok: true }, data);
            setMessage(result.message ?? "");
          });
        }}
      >
        <input type="hidden" name="tournamentId" value={tournamentId} />
        <input type="hidden" name="size" value={size} />
        <ol className="grid gap-1">
          {names.map((name, index) => (
            <li key={index} className="grid grid-cols-[2.5rem_1fr] items-center gap-2">
              <span className="text-right font-display text-lg font-semibold tabular">{index + 1}</span>
              <input
                className="rounded-xl border border-line bg-card px-3 py-2"
                name={`name${index + 1}`}
                value={name}
                disabled={!draft}
                placeholder="Pase"
                onChange={(event) => {
                  const next = [...names];
                  next[index] = event.target.value;
                  setNames(next);
                }}
              />
            </li>
          ))}
        </ol>
        {message ? <p className="text-sm font-semibold">{message}</p> : null}
        {draft ? (
          <button type="submit" disabled={pending} className="rounded-full bg-felt px-5 py-3 font-semibold text-white disabled:opacity-60">
            {pending ? "Guardando…" : "Guardar lista"}
          </button>
        ) : null}
      </form>
      {draft ? (
        <button
          type="button"
          disabled={pending}
          className="rounded-full border border-felt px-5 py-3 font-semibold text-felt disabled:opacity-60"
          onClick={() => {
            const data = new FormData();
            data.set("tournamentId", tournamentId);
            data.set("size", String(size));
            names.forEach((name, index) => data.set(`name${index + 1}`, name));
            start(async () => {
              const saved = await saveExpressRosterAction({ ok: true }, data);
              if (!saved.ok) {
                setMessage(saved.message ?? "No se pudo guardar la lista.");
                return;
              }
              const startData = new FormData();
              startData.set("tournamentId", tournamentId);
              await startTournamentAction(startData);
            });
          }}
        >
          Arrancar cuadro
        </button>
      ) : null}
    </div>
  );
}
