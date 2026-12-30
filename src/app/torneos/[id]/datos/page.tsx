import { notFound } from "next/navigation";
import { setResetAction, updateDetailsAction } from "@/app/actions";
import { PurseForm, ResultsTable, StandingsList } from "@/components/standings-panel";
import { MODALITIES } from "@/lib/catalog";
import { appBaseUrl } from "@/lib/lan";
import { prisma } from "@/lib/db";
import { presentTournament } from "@/lib/present";

export const dynamic = "force-dynamic";

const inputClass = "w-full rounded-xl border border-line bg-card px-3 py-2 outline-none focus:ring-2 focus:ring-felt/30";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament ? `Datos · ${tournament.name}` : "Datos" };
}

export default async function DatosPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const view = await presentTournament(id);
  if (!view) notFound();
  const tournament = view.bundle.tournament;
  const finalStarted = view.bundle.state.matches.GF?.status === "complete";

  return (
    <main className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_22rem]">
      <div className="space-y-6">
        <header>
          <h1 className="font-display text-4xl font-semibold">Datos del torneo</h1>
          <p className="mt-1 text-muted">Bolsa, premios y revancha. Esto no sale en la pantalla de la tele.</p>
        </header>
        <p className="rounded-3xl border border-line bg-card p-4">
          <span className="text-sm font-semibold">Dirección que usan los QR</span>
          <span className="mt-1 block break-all font-display text-2xl">{appBaseUrl()}</span>
          <span className="mt-2 block text-sm text-muted">
            En la casa es la IP de esta computadora. En Render se usa PUBLIC_BASE_URL. Los celulares tienen que estar en la misma red Wi-Fi.
          </span>
        </p>
        {query.error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}
        <form action={updateDetailsAction} className="grid gap-3 rounded-3xl border border-line bg-card p-4 md:grid-cols-2">
          <input type="hidden" name="tournamentId" value={id} />
          <input type="hidden" name="returnTo" value={`/torneos/${id}/datos`} />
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
            Tolerancia si no llegan (minutos)
            <input className={`${inputClass} mt-1 font-normal`} type="number" name="noShowToleranceMin" min={1} max={30} defaultValue={tournament.noShowToleranceMin} />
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
            <button type="submit" className="rounded-full bg-felt px-4 py-2 text-sm font-semibold text-white">
              Guardar datos
            </button>
          </div>
        </form>
        <PurseForm
          tournamentId={id}
          bolsaGarantizada={tournament.bolsaGarantizada}
          entradas={tournament.entradas}
          bolsaAcumulada={tournament.bolsaAcumulada}
          players={tournament.players.length}
        />
        <ResultsTable tournamentId={id} rows={view.prizeRows} />
        {tournament.format !== "groups_knockout" && tournament.status !== "draft" && !finalStarted ? (
          <form action={setResetAction} className="rounded-3xl border border-line bg-card p-4 text-sm">
            <input type="hidden" name="tournamentId" value={id} />
            <label className="flex items-start gap-3">
              <input type="checkbox" name="resetFinal" defaultChecked={tournament.resetFinal} className="mt-1 size-4 accent-felt" />
              <span>
                <span className="font-semibold">Revancha si gana el de perdedores</span>
                <span className="mt-1 block text-muted">Puedes cambiarlo hasta que se juegue la gran final.</span>
              </span>
            </label>
            <button type="submit" className="mt-3 rounded-full border border-line px-4 py-2 font-semibold">
              Guardar revancha
            </button>
          </form>
        ) : null}
      </div>
      <aside className="rounded-3xl border border-line bg-card/60 p-4">
        <StandingsList rows={view.standings} />
      </aside>
    </main>
  );
}
