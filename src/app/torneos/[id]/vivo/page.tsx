import { notFound } from "next/navigation";
import { VivoBoard } from "@/components/vivo-board";
import { displayName } from "@/lib/bracket/format";
import { prisma } from "@/lib/db";
import { raceLabel, raceToForMatch } from "@/lib/race";
import { loadBundle, placementRows } from "@/lib/tournament";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament ? `En vivo · ${tournament.name}` : "En vivo" };
}

export default async function VivoPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const bundle = await loadBundle(id);
  if (!bundle) notFound();
  const names = new Map(bundle.tournament.players.map((player) => [player.id, displayName(player)]));
  const nameOf = (ref: string | null, bye: boolean) => {
    if (bye) return "Pase";
    if (!ref) return "Por definir";
    return names.get(ref) ?? "Jugador";
  };
  const rows = bundle.tournament.matches
    .filter((match) => !match.auto)
    .map((match) => ({
      key: match.matchKey,
      label: match.label,
      round: match.columnLabel,
      mesa: match.tableNumber,
      raceTo: raceToForMatch(bundle.tournament, match.side),
      score0: match.score0,
      score1: match.score1,
      name0: nameOf(match.slot0PlayerId, match.slot0Bye),
      name1: nameOf(match.slot1PlayerId, match.slot1Bye),
      status: match.status,
      side: match.side,
      roundIndex: match.roundIndex,
    }));

  const roundMap = new Map<string, typeof rows>();
  for (const row of rows) {
    const title = row.side === "losers" ? `Perdedores ${row.roundIndex + 1}` : row.side === "winners" ? row.round : "Final";
    const list = roundMap.get(title) ?? [];
    list.push(row);
    roundMap.set(title, list);
  }

  const standings = placementRows(bundle)
    .filter((row) => row.kind !== "active")
    .map((row) => ({
      name: names.get(row.playerId) ?? "Jugador",
      label: row.kind === "champion" ? "Campeón" : row.from === row.to ? `${row.from}º` : `${row.from}–${row.to}`,
    }));

  const status =
    bundle.tournament.status === "draft" ? "Inscripciones" : bundle.tournament.status === "done" ? "Terminado" : "En juego";

  return (
    <VivoBoard
      tournamentId={id}
      revision={bundle.tournament.revision}
      title={bundle.tournament.name}
      status={status}
      race={raceLabel(bundle.tournament)}
      live={rows.filter((row) => row.status === "live")}
      ready={rows.filter((row) => row.status === "ready")}
      done={rows.filter((row) => row.status === "done")}
      rounds={[...roundMap.entries()].map(([title, matches]) => ({ title, matches }))}
      standings={standings}
    />
  );
}
