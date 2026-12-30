import Link from "next/link";
import { notFound } from "next/navigation";
import { AutoRefresh } from "@/components/auto-refresh";
import { BracketBoard } from "@/components/bracket-board";
import { GroupsBoard } from "@/components/groups-board";
import { FullSheet } from "@/components/full-sheet";
import { MatchCard } from "@/components/match-cards";
import { StandingsList } from "@/components/standings-panel";
import { cx } from "@/lib/cx";
import { defaultGroupsTab } from "@/lib/bracket-view";
import { prisma } from "@/lib/db";
import { presentTournament } from "@/lib/present";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament ? `Cuadro · ${tournament.name}` : "Cuadro" };
}

export default async function BracketPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ vista?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const view = await presentTournament(id);
  if (!view) notFound();
  if (view.bundle.tournament.status === "draft") {
    return (
      <main>
        <h1 className="font-display text-4xl font-semibold">El cuadro se arma al empezar</h1>
        <Link href={`/torneos/${id}/jugadores`} className="mt-4 inline-flex rounded-full bg-felt px-5 py-2.5 font-semibold text-white">
          Ir a jugadores
        </Link>
      </main>
    );
  }

  if (view.bundle.tournament.format === "single_elimination") {
    return (
      <main className="space-y-4">
        <AutoRefresh />
        <header>
          <h1 className="font-display text-4xl font-semibold">Eliminación directa</h1>
          <p className="text-sm text-muted">El número de la tómbola arma el cuadro. Un hueco es Pase.</p>
        </header>
        <BracketBoard rounds={view.winners} initialZoom={view.bundle.def.size >= 32 ? 0.55 : 0.8} />
      </main>
    );
  }

  if (view.bundle.tournament.format === "groups_knockout") {
    return (
      <main className="space-y-4">
        <AutoRefresh />
        <header>
          <h1 className="font-display text-4xl font-semibold">Grupos y eliminación</h1>
          <p className="text-sm text-muted">Cada grupo juega 5 partidos. Pasan el 1° y el 2° al cuadro de eliminación directa.</p>
        </header>
        <GroupsBoard
          groups={view.groups}
          knockout={view.winners}
          zoom={view.bundle.def.size >= 64 ? 0.4 : 0.62}
          initialTab={defaultGroupsTab(view.groups, view.winners)}
        />
      </main>
    );
  }

  const size = view.bundle.def.size;
  const allowed = size === 16 ? ["hoja", "ganadores", "perdedores", "final"] : ["ganadores", "perdedores", "final"];
  const requested = query.vista && allowed.includes(query.vista) ? query.vista : size === 16 ? "hoja" : "ganadores";
  const zoom = size >= 64 ? 0.45 : size >= 32 ? 0.62 : 1;
  const tabs = (size === 16 ? [["hoja", "Hoja"]] : []).concat([
    ["ganadores", "Ganadores"],
    ["perdedores", "Perdedores"],
    ["final", "Final"],
  ]) as [string, string][];
  const tournament = view.bundle.tournament;
  const [grand, reset] = view.grand;
  const sheet = requested === "hoja";

  return (
    <main className={sheet ? "flex h-[calc(100dvh-8.75rem)] min-h-[520px] flex-col overflow-hidden" : "space-y-4"}>
      <AutoRefresh />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-4xl font-semibold">Cuadro</h1>
          {sheet ? (
            <p className="text-sm text-muted">Hoja completa: perdedores a la izquierda, ganadores y final a la derecha.</p>
          ) : (
            <p className="text-sm text-muted">Cuadro de {size}. Desliza o acerca para leer los nombres.</p>
          )}
        </div>
        <div className="flex flex-wrap gap-2">
          {tabs.map(([key, label]) => (
            <Link
              key={key}
              href={`/torneos/${id}/bracket?vista=${key}`}
              className={cx("rounded-full px-4 py-2 text-sm font-semibold", requested === key ? "bg-felt text-white" : "border border-line bg-card")}
            >
              {label}
            </Link>
          ))}
        </div>
      </header>
      <div className={cx("grid items-stretch gap-4 xl:grid-cols-[minmax(0,1fr)_18rem]", sheet && "h-full min-h-0 flex-1 overflow-hidden")}>
        <div className={cx("min-w-0", sheet && "flex h-full min-h-0 flex-col")}>
          {sheet ? <FullSheet losers={view.losers} winners={view.winners} grand={view.grand} fit /> : null}
          {requested === "ganadores" ? <BracketBoard rounds={view.winners} initialZoom={zoom} /> : null}
          {requested === "perdedores" ? <BracketBoard rounds={view.losers} initialZoom={zoom} /> : null}
          {requested === "final" && grand ? (
            <div className="grid gap-4 xl:grid-cols-2">
              <MatchCard match={grand} large />
              {tournament.resetFinal || view.bundle.state.resetTriggered ? (
                reset && (view.bundle.state.resetTriggered || reset.players.some((player) => !player.pending)) ? (
                  <MatchCard match={reset} large />
                ) : (
                  <p className="rounded-3xl border border-dashed border-line bg-card px-5 py-6 text-lg text-muted">
                    Revancha encendida. Si gana el de perdedores, aquí aparece el segundo partido.
                  </p>
                )
              ) : (
                <p className="rounded-3xl border border-dashed border-line bg-card px-5 py-6 text-lg text-muted">
                  Revancha apagada. La gran final es un solo partido.
                </p>
              )}
            </div>
          ) : null}
        </div>
        <aside className="overflow-auto rounded-3xl border border-line bg-card/60 p-4">
          <StandingsList rows={view.standings} />
        </aside>
      </div>
    </main>
  );
}
