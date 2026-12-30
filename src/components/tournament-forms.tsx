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
  const [format, setFormat] = useState("double_elimination");
  const groups = format === "groups_knockout";
  const [mode, setMode] = useState("full");
  const express = mode === "express";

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
      <fieldset>
        <legend className="text-sm font-semibold">Modo</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[
            ["full", "Completo", "Marcador en el celular, avisos y vista pública."],
            ["express", "Express", "Una persona captura el marcador final en la mesa de control."],
          ].map(([value, label, hint]) => (
            <label key={value} className={`cursor-pointer rounded-2xl border px-4 py-3 ${mode === value ? "border-felt bg-ok-soft" : "border-line bg-card"}`}>
              <input
                className="sr-only"
                type="radio"
                name="mode"
                value={value}
                checked={mode === value}
                onChange={() => {
                  setMode(value);
                  if (value === "express" && format === "groups_knockout") setFormat("single_elimination");
                  if (value === "express" && size === 64) setSize(16);
                }}
              />
              <span className="block font-semibold">{label}</span>
              <span className="mt-1 block text-xs text-muted">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {express ? null : (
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
      )}
      <fieldset>
        <legend className="text-sm font-semibold">Formato</legend>
        <div className="mt-2 grid gap-2 sm:grid-cols-2">
          {[
            ["double_elimination", "Doble eliminación", "Cuadro de ganadores y perdedores."],
            ...(express
              ? [["single_elimination", "Eliminación directa", "Un partido y el que pierde sale."]]
              : [["groups_knockout", "Grupos de 4 + Eliminación directa", "5 partidos por grupo y luego eliminación directa."]]),
          ].map(([value, label, hint]) => (
            <label key={value} className={`cursor-pointer rounded-2xl border px-4 py-3 ${format === value ? "border-felt bg-ok-soft" : "border-line bg-card"}`}>
              <input
                className="sr-only"
                type="radio"
                name="format"
                value={value}
                checked={format === value}
                onChange={() => {
                  setFormat(value);
                  if (value === "double_elimination" && size === 8) setSize(16);
                }}
              />
              <span className="block font-semibold">{label}</span>
              <span className="mt-1 block text-xs text-muted">{hint}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {express ? (
        <>
          <input type="hidden" name="modality" value="bola8" />
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold">
              Carrera
              <input className={`${inputClass} mt-1 font-normal`} name="raceTo" type="number" min={1} max={99} defaultValue={5} required />
            </label>
            <label className="block text-sm font-semibold">
              Carrera final
              <input className={`${inputClass} mt-1 font-normal`} name="finalRaceTo" type="number" min={1} max={99} placeholder="Igual que la carrera" />
            </label>
          </div>
        </>
      ) : (
      <>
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
          {groups ? "Carrera fase de grupos" : "Carrera ganadores"}
          <input className={`${inputClass} mt-1 font-normal`} name="raceTo" type="number" min={1} max={99} defaultValue={5} required />
        </label>
      </div>
      {groups ? (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Carrera eliminación directa
            <input className={`${inputClass} mt-1 font-normal`} name="raceToKnockout" type="number" min={1} max={99} placeholder="Igual que grupos" />
          </label>
          <label className="block text-sm font-semibold">
            Carrera final
            <input className={`${inputClass} mt-1 font-normal`} name="finalRaceTo" type="number" min={1} max={99} placeholder="Igual que grupos" />
          </label>
        </div>
      ) : (
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="block text-sm font-semibold">
            Carrera perdedores
            <input className={`${inputClass} mt-1 font-normal`} name="losersRaceTo" type="number" min={1} max={99} placeholder="Igual que ganadores" />
          </label>
          <label className="block text-sm font-semibold">
            Carrera final
            <input className={`${inputClass} mt-1 font-normal`} name="finalRaceTo" type="number" min={1} max={99} placeholder="Igual que ganadores" />
          </label>
        </div>
      )}
      </>
      )}
      <fieldset>
        <legend className="text-sm font-semibold">Tamaño del cuadro</legend>
        <div className="mt-2 grid grid-cols-3 gap-2">
          {(express ? (format === "double_elimination" ? [16, 32] : [8, 16, 32]) : [16, 32, 64]).map((option) => (
            <label key={option} className={`cursor-pointer rounded-2xl border px-3 py-4 text-center ${size === option ? "border-felt bg-ok-soft" : "border-line bg-card"}`}>
              <input className="sr-only" type="radio" name="bracketSize" value={option} checked={size === option} onChange={() => setSize(option)} />
              <span className="font-display text-3xl font-semibold">{option}</span>
              <span className="mt-1 block text-xs text-muted">{groups ? `${option / 4} grupos` : "jugadores"}</span>
            </label>
          ))}
        </div>
      </fieldset>
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="block text-sm font-semibold">
          Mesas disponibles
          <input className={`${inputClass} mt-1 font-normal`} name="tableCount" type="number" min={1} max={32} placeholder="Manual" required={express} />
        </label>
        {express ? null : (
        <label className="flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
          <input type="checkbox" name="autoAssignTables" defaultChecked className="mt-1 size-4 accent-felt" />
          <span>
            <span className="font-semibold">Asignar mesas en automático</span>
            <span className="mt-1 block text-muted">Si hay mesas, el siguiente partido de la fila entra solo cuando se libera una.</span>
          </span>
        </label>
        )}
      </div>
      {express ? null : (
      <>
      <label className="flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
        <input type="checkbox" name="emailNotificationsEnabled" defaultChecked className="mt-1 size-4 accent-felt" />
        <span>
          <span className="font-semibold">Avisos por correo</span>
          <span className="mt-1 block text-muted">Manda el aviso de mesa y el pre-aviso a quien tenga correo.</span>
        </span>
      </label>
      <label className="block text-sm font-semibold">
        Pre-aviso cuando falten
        <select className={`${inputClass} mt-1 font-normal`} name="preAlertGamesRemaining" defaultValue="1">
          <option value="0">Desactivado</option>
          <option value="1">1 juego (punto de partido)</option>
          <option value="2">2 juegos</option>
        </select>
      </label>
      {groups || express ? null : (
        <label className="flex items-start gap-3 rounded-2xl border border-line bg-card p-4 text-sm">
          <input type="checkbox" name="resetFinal" className="mt-1 size-4 accent-felt" />
          <span>
            <span className="font-semibold">Revancha de la gran final</span>
            <span className="mt-1 block text-muted">
              Apagada por defecto: una sola final. Si la enciendes y gana el que viene de perdedores, se juega otro partido (la línea punteada de la hoja).
            </span>
          </span>
        </label>
      )}
      </>
      )}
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
  format = "double_elimination",
}: {
  tournamentId: string;
  bracketSize: number;
  taken: number[];
  format?: string;
}) {
  const router = useRouter();
  const [error, setError] = useState<string | null>(null);
  const [pending, start] = useTransition();
  const [groupHint, setGroupHint] = useState<string | null>(null);

  return (
    <form
      className="grid gap-3 rounded-3xl border border-line bg-card p-4 md:grid-cols-2 xl:grid-cols-3 md:items-end"
      onSubmit={(event) => {
        event.preventDefault();
        const form = event.currentTarget;
        const data = new FormData(form);
        const email = String(data.get("email") ?? "").trim();
        if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
          setError("El correo no se ve bien.");
          return;
        }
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
        <input
          className={`${inputClass} mt-1 font-normal`}
          name="bracketNumber"
          type="number"
          required
          min={1}
          max={bracketSize}
          inputMode="numeric"
          placeholder="1"
          onChange={(event) => {
            const number = Number(event.target.value);
            if (format !== "groups_knockout" || !Number.isInteger(number) || number < 1) {
              setGroupHint(null);
              return;
            }
            const code = "ABCDEFGHIJKLMNOP"[Math.floor((number - 1) / 4)] ?? "?";
            setGroupHint(`#${number} → Grupo ${code}`);
          }}
        />
        {groupHint ? <span className="mt-1 block text-xs font-semibold text-felt">{groupHint}</span> : null}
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
        WhatsApp / Teléfono
        <input className={`${inputClass} mt-1 font-normal`} name="phone" placeholder="81 0000 0000" />
      </label>
      <label className="text-sm font-semibold">
        Correo electrónico
        <input className={`${inputClass} mt-1 font-normal`} name="email" type="email" placeholder="jugador@correo.com" />
      </label>
      <button type="submit" disabled={pending} className="rounded-full bg-felt px-4 py-2 font-semibold text-white hover:bg-felt-dark disabled:opacity-60">
        {pending ? "…" : "Agregar"}
      </button>
      {error ? <p className="text-sm font-semibold text-danger md:col-span-3">{error}</p> : null}
    </form>
  );
}
