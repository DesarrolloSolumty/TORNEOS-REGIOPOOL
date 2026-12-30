import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { GroupsBoard } from "@/components/groups-board";
import { MatchWall } from "@/components/match-wall";
import { formatClock, displayName } from "@/lib/bracket/format";
import { formatDate, modalityLabel } from "@/lib/catalog";
import { defaultGroupsTab } from "@/lib/bracket-view";
import { prisma } from "@/lib/db";
import { TestEmailForm } from "@/components/test-email";
import { VivoShare } from "@/components/vivo-share";
import { ExpressBoard } from "@/components/express-board";
import { correctability } from "@/lib/tournament";
import { emailSettings } from "@/lib/email";
import { appBaseUrl } from "@/lib/lan";
import { presentTournament } from "@/lib/present";
import { raceLabel, raceToForMatch } from "@/lib/race";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament?.name ?? "Torneo" };
}

export default async function DashboardPage({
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
  if (tournament.status === "draft") {
    return (
      <main>
        <h1 className="font-display text-4xl font-semibold">Todavía no empieza</h1>
        <p className="mt-2 text-lg text-muted">Primero anota a los jugadores y arranca el cuadro.</p>
        <Link href={`/torneos/${id}/jugadores`} className="mt-4 inline-flex rounded-full bg-felt px-5 py-2.5 font-semibold text-white">
          Ir a jugadores
        </Link>
      </main>
    );
  }
  const champion = tournament.players.find((player) => player.id === tournament.championId);

  if (tournament.mode === "express") {
    const last = [...tournament.matches]
      .filter((match) => match.status === "done" && !match.auto && match.finishedAt)
      .sort((a, b) => (b.finishedAt?.getTime() ?? 0) - (a.finishedAt?.getTime() ?? 0))[0];
    const canUndo = last ? (await correctability(id, last.matchKey)).ok : false;
    const raceFor = Object.fromEntries(view.live.map((match) => [match.matchKey, raceToForMatch(tournament, match.side)]));
    return (
      <main className="space-y-4">
        <AutoRefresh />
        <header className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm text-muted">Express · {raceLabel(tournament)}</p>
            <h1 className="font-display text-4xl font-semibold">Mesa de control</h1>
          </div>
          <div className="flex gap-2">
            <Link href={`/torneos/${id}/bracket`} className="rounded-full border border-line px-4 py-2 font-semibold">
              Cuadro
            </Link>
            <Link href={`/torneos/${id}/pantalla`} className="rounded-full bg-felt px-4 py-2 font-semibold text-white">
              Pantalla
            </Link>
          </div>
        </header>
        {champion ? <p className="rounded-3xl bg-felt px-5 py-3 font-display text-3xl font-semibold text-white">Campeón: {displayName(champion)}</p> : null}
        {query.error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}
        <ExpressBoard
          tournamentId={id}
          live={view.live}
          ready={view.ready}
          raceFor={raceFor}
          toleranceMin={tournament.noShowToleranceMin}
          canUndo={canUndo}
        />
      </main>
    );
  }

  return (
    <main>
      <AutoRefresh />
      <header className="mb-4 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm text-muted xl:text-base">
            {formatDate(tournament.date)}
            {tournament.venue ? ` · ${tournament.venue}` : ""} · {modalityLabel(tournament.modality)} · {raceLabel(tournament)}
          </p>
          <h1 className="font-display text-4xl font-semibold xl:text-5xl">Tablero</h1>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          {[
            ["En curso", String(view.live.length)],
            ["Listos", String(view.ready.length)],
            ["Jugados", String(view.done.length)],
            ["Promedio", view.averageMs == null ? "—" : formatClock(view.averageMs)],
          ].map(([label, value]) => (
            <p key={label} className="rounded-2xl border border-line bg-card px-4 py-2">
              <span className="block text-[11px] font-semibold uppercase tracking-wide text-muted">{label}</span>
              <span className="font-display text-3xl font-semibold tabular">{value}</span>
            </p>
          ))}
          <Link href={`/torneos/${id}/pantalla`} className="rounded-full bg-felt px-5 py-3 font-semibold text-white hover:bg-felt-dark">
            Pantalla
          </Link>
          <VivoShare url={`${appBaseUrl()}/torneos/${id}/vivo`} />
        </div>
      </header>
      {champion ? (
        <p className="mb-4 rounded-3xl bg-felt px-5 py-3 font-display text-3xl font-semibold text-white">Campeón: {displayName(champion)}</p>
      ) : null}
      {query.error ? <p className="mb-4 rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}
      <TestEmailForm provider={emailSettings().provider} />
      {tournament.tableCount ? (
        <section className="mb-4 rounded-3xl border border-line bg-card p-4">
          <h2 className="font-display text-2xl font-semibold">Mesas</h2>
          <p className="mt-1 text-sm text-muted">
            {tournament.autoAssignTables ? "Asignación automática." : "Asignación manual."}{" "}
            {Array.from({ length: tournament.tableCount }, (_, index) => {
              const table = String(index + 1);
              const busy = view.live.find((match) => match.tableNumber === table);
              return busy ? `Mesa ${table}: ${busy.label}` : `Mesa ${table}: libre`;
            }).join(" · ")}
          </p>
          <p className="mt-2 text-sm">
            <span className="font-semibold">Siguientes: </span>
            {view.ready.length ? view.ready.map((match) => match.label).join(", ") : "nadie en fila"}
          </p>
        </section>
      ) : null}
      <MatchWall
        live={view.live}
        ready={view.ready}
        done={view.done}
        byes={view.byes}
        standings={view.standings}
        datosHref={`/torneos/${id}/datos`}
      />
      {tournament.format === "groups_knockout" ? (
        <div className="mt-6">
          <GroupsBoard groups={view.groups} knockout={view.winners} initialTab={defaultGroupsTab(view.groups, view.winners)} />
        </div>
      ) : null}
    </main>
  );
}
