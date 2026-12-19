"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { addPlayerAction, createTournamentAction } from "@/app/actions";
import { MODALITIES } from "@/lib/catalog";

const inputClass = "w-full rounded-xl border border-line bg-card px-3 py-2 text-ink outline-none focus:ring-2 focus:ring-felt/30";

export function CreateForm() {
  const [state, setState] = useState<{ ok: boolean; message?: string }>({ ok: true });
  const [pending, start] = useTransition();
  const [size, setSize] = useState(16);

  return (
    <form
      className="space-y-5"
      onSubmit={(event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        start(async () => {
          const result = await createTournamentAction({ ok: true }, data);
          if (result) setState(result);
        });
      }}
    >
      <label className="block text-sm font-semibold">
        Nombre
        <input className={`${inputClass} mt-1 font-normal`} name="name" required minLength={2} placeholder="Copa de la casa" />
      </label>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Fecha
          <input className={`${inputClass} mt-1 font-normal`} type="date" name="date" required />
        </label>
        <label className="block text-sm font-semibold">
          Lugar
          <input className={`${inputClass} mt-1 font-normal`} name="venue" placeholder="Billar, colonia, ciudad" />
        </label>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Modalidad
          <select className={`${inputClass} mt-1 font-normal`} name="modality" defaultValue="bola8">
            {MODALITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
        <label className="block text-sm font-semibold">
          Carrera a
          <input className={`${inputClass} mt-1 font-normal`} name="raceTo" type="number" min={1} max={99} defaultValue={5} required />
        </label>
      </div>
      <fieldset>
        <legend className="text-sm font-semibold">Tamaño del cuadro</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {[16, 32, 64].map((option) => (
            <label key={option} className={`cursor-pointer rounded-2xl border px-3 py-4 text-center ${size === option ? "border-felt bg-ok-soft" : "border-line bg-card"}`}>
              <input className="sr-only" type="radio" name="bracketSize" value={option} checked={size === option} onChange={() => setSize(option)} />
              <span className="font-display text-3xl font-semibold">{option}</span>
              <span className="mt-1 block text-xs text-muted">jugadores</span>
            </label>
          ))}
        </div>
      </fieldset>
      <label className="flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
        <input type="checkbox" name="resetFinal" className="mt-1 size-4 accent-felt" />
        <span>
          <span className="font-semibold">Revancha de la gran final</span>
          <span className="mt-1 block text-muted">
            Apagada por defecto: una sola final. Si la enciendes y gana el que viene de perdedores, se juega otro partido (la línea punteada de la hoja).
          </span>
        </span>
      </label>
      {state.ok === false ? <p className="text-sm font-semibold text-danger">{state.message}</p> : null}
      <button type="submit" disabled={pending} className="rounded-full bg-felt px-5 py-3 font-semibold text-white hover:bg-felt-dark disabled:opacity-60">
        {pending ? "Creando…" : "Crear torneo"}
      </button>
    </form>
  );
}

export function AddPlayerForm({
  tournamentId,
  bracketSize,
  taken,
}: {
  tournamentId: string;
  bracketSize: number;
  taken: number[];
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();

  return (
    <form
      className="grid gap-3 rounded-3xl border border-line bg-card p-4 md:grid-cols-[7rem_1.2fr_1fr_0.8fr_auto] md:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const number = Number(data.get("bracketNumber"));
        if (!Number.isInteger(number) || number < 1 || number > bracketSize) {
          setError(`El número tiene que ser del 1 al ${bracketSize}.`);
          return;
        }
        if (taken.includes(number)) {
          setError(`El número ${number} ya está ocupado.`);
          return;
        }
        start(async () => {
          const result = await addPlayerAction({ ok: true }, data);
          if (result.ok) {
            setError(null);
            form.reset();
            router.refresh();
          } else setError(result.message);
        });
      }}
    >
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <label className="text-sm font-semibold">
        Número en el bracket
        <input className={`${inputClass} mt-1 font-normal`} name="bracketNumber" type="number" required min={1} max={bracketSize} inputMode="numeric" placeholder="1" />
      </label>
      <label className="text-sm font-semibold">
        Nombre
        <input className={`${inputClass} mt-1 font-normal`} name="name" required minLength={2} placeholder="Miguel Hernández" />
      </label>
      <label className="text-sm font-semibold">
        Apodo
        <input className={`${inputClass} mt-1 font-normal`} name="nickname" placeholder="El Chato" />
      </label>
      <label className="text-sm font-semibold">
        Teléfono
        <input className={`${inputClass} mt-1 font-normal`} name="phone" placeholder="81 0000 0000" />
      </label>
      <button type="submit" disabled={pending} className="rounded-full bg-felt px-4 py-2 font-semibold text-white hover:bg-felt-dark disabled:opacity-60">
        {pending ? "…" : "Agregar"}
      </button>
      {error ? <p className="text-sm font-semibold text-danger md:col-span-5">{error}</p> : null}
    </form>
  );
}
