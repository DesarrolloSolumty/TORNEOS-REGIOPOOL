import Link from "next/link";
import { notFound } from "next/navigation";
import {
  removePlayerAction,
  setBracketSizeAction,
  startTournamentAction,
  updateDetailsAction,
  updatePlayerAction,
} from "@/app/actions";
import { AddPlayerForm } from "@/components/tournament-forms";
import { ExpressRoster } from "@/components/express-roster";
import { MODALITIES, modalityLabel } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { groupOf } from "@/lib/groups/engine";

export const dynamic = "force-dynamic";

const inputClass = "w-full rounded-xl border border-line bg-card px-3 py-2 outline-none focus:ring-2 focus:ring-felt/30";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament ? `Jugadores · ${tournament.name}` : "Jugadores" };
}

export default async function PlayersPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const tournament = await prisma.tournament.findUnique({
    where: { id },
    include: { players: { orderBy: [{ bracketNumber: { sort: "asc", nulls: "last" } }, { name: "asc" }] } },
  });
  if (!tournament) notFound();
  const draft = tournament.status === "draft";
  if (tournament.mode === "express") {
    const names = Array.from({ length: tournament.bracketSize }, (_, index) => {
      const player = tournament.players.find((item) => item.bracketNumber === index + 1);
      return player?.name ?? "";
    });
    return (
      <main className="space-y-4">
        <h1 className="font-display text-4xl font-semibold">Lista Express</h1>
        <p className="text-muted">El número es la tómbola. Si dejas el renglón vacío, esa línea es Pase.</p>
        {query.error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}
        <ExpressRoster tournamentId={id} size={tournament.bracketSize} initial={names} draft={draft} />
      </main>
    );
  }
  const taken = tournament.players.flatMap((player) => (player.bracketNumber == null ? [] : [player.bracketNumber]));
  const free: number[] = [];
  for (let number = 1; number <= tournament.bracketSize; number += 1) {
    if (!taken.includes(number)) free.push(number);
  }

  return (
    <main className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-semibold">Jugadores</h1>
          <p className="mt-1 text-muted">
            {tournament.players.length} de {tournament.bracketSize}.{" "}
            {tournament.format === "groups_knockout"
              ? "El número de la tómbola arma el grupo: 1–4 Grupo A, 5–8 Grupo B, y así."
              : `El número de la tómbola es la línea: 1 arriba, ${tournament.bracketSize} abajo.`}
          </p>
        </div>
        {!draft ? (
          <Link href={`/torneos/${id}`} className="rounded-full bg-felt px-4 py-2 text-sm font-semibold text-white">
            Ver tablero
          </Link>
        ) : null}
      </header>
      {query.error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}

      <form action={updateDetailsAction} className="grid gap-3 rounded-3xl border border-line bg-card p-4 md:grid-cols-2">
        <input type="hidden" name="tournamentId" value={id} />
        <label className="text-sm font-semibold">
          Nombre
          <input className={`${inputClass} mt-1 font-normal`} name="name" defaultValue={tournament.name} required />
        </label>
        <label className="text-sm font-semibold">
          Fecha
          <input className={`${inputClass} mt-1 font-normal`} type="date" name="date" defaultValue={tournament.date} required />
        </label>
        <label className="text-sm font-semibold">
          Lugar
          <input className={`${inputClass} mt-1 font-normal`} name="venue" defaultValue={tournament.venue} />
        </label>
        <label className="text-sm font-semibold">
          Modalidad
          <select className={`${inputClass} mt-1 font-normal`} name="modality" defaultValue={tournament.modality}>
            {MODALITIES.map((item) => (
              <option key={item.id} value={item.id}>
                {item.label}
              </option>
            ))}
          </select>
        </label>
          <label className="text-sm font-semibold">
            {tournament.format === "groups_knockout" ? "Carrera fase de grupos" : "Carrera ganadores"}
            <input className={`${inputClass} mt-1 font-normal`} type="number" name="raceTo" min={1} max={99} defaultValue={tournament.raceTo} />
          </label>
          {tournament.format === "groups_knockout" ? (
            <>
              <input type="hidden" name="raceToGroups" value={tournament.raceToGroups ?? tournament.raceTo} />
              <label className="text-sm font-semibold">
                Carrera eliminación directa
                <input className={`${inputClass} mt-1 font-normal`} type="number" name="raceToKnockout" min={1} max={99} defaultValue={tournament.raceToKnockout ?? ""} placeholder="Igual que grupos" />
              </label>
            </>
          ) : (
            <label className="text-sm font-semibold">
              Carrera perdedores
              <input className={`${inputClass} mt-1 font-normal`} type="number" name="losersRaceTo" min={1} max={99} defaultValue={tournament.losersRaceTo ?? ""} placeholder="Igual que ganadores" />
            </label>
          )}
          <label className="text-sm font-semibold">
            Carrera final
            <input className={`${inputClass} mt-1 font-normal`} type="number" name="finalRaceTo" min={1} max={99} defaultValue={tournament.finalRaceTo ?? ""} placeholder="Igual que ganadores" />
          </label>
          <label className="text-sm font-semibold">
            Mesas disponibles
            <input className={`${inputClass} mt-1 font-normal`} type="number" name="tableCount" min={1} max={32} defaultValue={tournament.tableCount ?? ""} placeholder="Manual" />
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="autoAssignTables" defaultChecked={tournament.autoAssignTables} className="size-4 accent-felt" />
            Asignar mesas en automático
          </label>
          <label className="flex items-center gap-2 text-sm font-semibold">
            <input type="checkbox" name="emailNotificationsEnabled" defaultChecked={tournament.emailNotificationsEnabled} className="size-4 accent-felt" />
            Avisos por correo
          </label>
          <label className="text-sm font-semibold">
            Pre-aviso cuando falten
            <select className={`${inputClass} mt-1 font-normal`} name="preAlertGamesRemaining" defaultValue={String(tournament.preAlertGamesRemaining)}>
              <option value="0">Desactivado</option>
              <option value="1">1 juego (punto de partido)</option>
              <option value="2">2 juegos</option>
            </select>
          </label>
        <div className="flex items-end">
          <button type="submit" className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
            Guardar datos
          </button>
        </div>
      </form>

      {draft ? (
        <form action={setBracketSizeAction} className="flex flex-wrap items-end gap-3">
          <input type="hidden" name="tournamentId" value={id} />
          <label className="text-sm font-semibold">
            Cuadro
            <select className={`${inputClass} mt-1 font-normal`} name="bracketSize" defaultValue={tournament.bracketSize}>
              <option value={16}>16</option>
              <option value={32}>32</option>
              <option value={64}>64</option>
            </select>
          </label>
          <button type="submit" className="rounded-full border border-line px-4 py-2 text-sm font-semibold">
            Cambiar tamaño
          </button>
          <span className="text-sm text-muted">Modalidad actual: {modalityLabel(tournament.modality)}</span>
        </form>
      ) : (
        <p className="text-sm text-muted">Cuadro de {tournament.bracketSize}. El número ya no se mueve; sí puedes corregir un nombre.</p>
      )}

      <p className="rounded-3xl border border-line bg-card px-4 py-3 text-sm">
        <span className="font-semibold">Números libres (serán Pase): </span>
        {free.length ? free.join(", ") : "ninguno"}
      </p>

      {draft && tournament.players.length < tournament.bracketSize ? (
        <AddPlayerForm tournamentId={id} bracketSize={tournament.bracketSize} taken={taken} format={tournament.format} />
      ) : null}

      <ol className="space-y-3">
        {tournament.players.map((player) => (
          <li key={player.id} className="rounded-3xl border border-line bg-card p-4">
            <form action={updatePlayerAction} className="grid gap-3 md:grid-cols-2 xl:grid-cols-3 md:items-end">
              <input type="hidden" name="tournamentId" value={id} />
              <input type="hidden" name="playerId" value={player.id} />
              <label className="text-xs font-semibold uppercase tracking-wide text-muted">
                Número
                {draft ? (
                  <input
                    className={`${inputClass} mt-1 font-display text-lg font-semibold text-felt`}
                    name="bracketNumber"
                    type="number"
                    min={1}
                    max={tournament.bracketSize}
                    defaultValue={player.bracketNumber ?? ""}
                    required
                  />
                ) : (
                  <span className="mt-1 grid size-12 place-items-center rounded-2xl bg-ok-soft font-display text-xl font-semibold text-felt">
                    {player.bracketNumber ?? "–"}
                  </span>
                )}
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-muted">
                Nombre
                <input className={`${inputClass} mt-1 text-sm font-normal normal-case`} name="name" defaultValue={player.name} required />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-muted">
                Apodo
                <input className={`${inputClass} mt-1 text-sm font-normal normal-case`} name="nickname" defaultValue={player.nickname ?? ""} />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-muted">
                WhatsApp / Teléfono
                <input className={`${inputClass} mt-1 text-sm font-normal normal-case`} name="phone" defaultValue={player.phone ?? ""} />
              </label>
              <label className="text-xs font-semibold uppercase tracking-wide text-muted">
                Correo electrónico
                <input className={`${inputClass} mt-1 text-sm font-normal normal-case`} name="email" type="email" defaultValue={player.email ?? ""} />
              </label>
              <button type="submit" className="rounded-full border border-line px-3 py-2 text-sm font-semibold">
                Guardar
              </button>
            </form>
            {player.phone || player.email ? (
              <p className="mt-2 text-xs text-muted">{[player.phone, player.email].filter(Boolean).join(" · ")}</p>
            ) : null}
            {tournament.format === "groups_knockout" && player.bracketNumber ? (
              <p className="mt-2 text-sm font-semibold text-felt">#{player.bracketNumber} → Grupo {groupOf(player.bracketNumber).code}</p>
            ) : null}
            {draft ? (
              <div className="mt-3 flex flex-wrap gap-2">
                <form action={removePlayerAction}>
                  <input type="hidden" name="tournamentId" value={id} />
                  <input type="hidden" name="playerId" value={player.id} />
                  <button type="submit" className="rounded-full px-3 py-1.5 text-sm font-semibold text-danger">
                    Quitar
                  </button>
                </form>
              </div>
            ) : null}
          </li>
        ))}
      </ol>

      {draft ? (
        <div className="flex flex-wrap gap-3">
          <form action={startTournamentAction}>
            <input type="hidden" name="tournamentId" value={id} />
            <button type="submit" className="rounded-full bg-felt px-5 py-2 font-semibold text-white hover:bg-felt-dark" disabled={tournament.players.length < 2}>
              Empezar torneo
            </button>
          </form>
        </div>
      ) : null}
    </main>
  );
}
