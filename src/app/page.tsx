import Link from "next/link";
import { modalityLabel, formatDate } from "@/lib/catalog";
import { prisma } from "@/lib/db";
import { displayName } from "@/lib/bracket/format";
import { DeleteTournamentButton } from "@/components/delete-tournament-button";

export const dynamic = "force-dynamic";

export default async function HomePage() {
  const tournaments = await prisma.tournament.findMany({
    orderBy: { createdAt: "desc" },
    include: { players: true, matches: { select: { status: true, auto: true } } },
  });

  return (
    <main className="px-5 py-6 xl:px-8">
      <section className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.16em] text-felt">Billar amateur</p>
          <h1 className="mt-1 font-display text-4xl font-semibold tracking-tight sm:text-5xl">Torneos de doble eliminación</h1>
          <p className="mt-3 max-w-2xl text-muted">
            Arma el cuadro, anota las carreras y deja el tablero en la tele. Sin cuentas: quien esté en la misma red puede verlo.
          </p>
        </div>
        <Link href="/torneos/nuevo" className="rounded-full bg-felt px-5 py-3 font-semibold text-white hover:bg-felt-dark">
          Nuevo torneo
        </Link>
      </section>

      {tournaments.length === 0 ? (
        <p className="mt-10 rounded-3xl border border-dashed border-line bg-card px-6 py-10 text-center text-muted">
          Todavía no hay torneos. Crea el primero y anota a la banda.
        </p>
      ) : (
        <ul className="mt-8 grid gap-4 md:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {tournaments.map((tournament) => {
            const played = tournament.matches.filter((match) => match.status === "done" && !match.auto).length;
            const real = tournament.matches.filter((match) => !match.auto).length;
            const champion = tournament.players.find((player) => player.id === tournament.championId);
            const status =
              tournament.status === "draft"
                ? "Inscripciones"
                : tournament.status === "done"
                  ? "Terminado"
                  : "En juego";
            return (
              <li key={tournament.id} className="flex h-full flex-col justify-between rounded-3xl border border-line bg-card p-5 hover:border-felt/50">
                <Link href={tournament.status === "draft" ? `/torneos/${tournament.id}/jugadores` : `/torneos/${tournament.id}`} className="block">
                  <div className="flex items-center justify-between gap-3">
                    <p className="text-sm text-muted">{formatDate(tournament.date)}</p>
                    <span className="rounded-full bg-ok-soft px-2.5 py-1 text-xs font-semibold text-felt">{status}</span>
                  </div>
                  <h2 className="mt-2 font-display text-2xl font-semibold">{tournament.name}</h2>
                  <p className="mt-1 text-sm text-muted">
                    {modalityLabel(tournament.modality)} · carrera a {tournament.raceTo} · cuadro de {tournament.bracketSize}
                  </p>
                  {tournament.venue ? <p className="mt-1 text-sm">{tournament.venue}</p> : null}
                </Link>
                <div className="mt-4 flex items-center justify-between gap-3">
                  <p className="text-sm font-semibold">
                    {tournament.status === "draft"
                      ? `${tournament.players.length} jugadores`
                      : tournament.status === "done" && champion
                        ? `Campeón: ${displayName(champion)}`
                        : `${played} de ${real} partidos jugados`}
                  </p>
                  <DeleteTournamentButton tournamentId={tournament.id} name={tournament.name} />
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </main>
  );
}
