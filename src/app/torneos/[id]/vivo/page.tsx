import { notFound } from "next/navigation";
import { VivoBoard } from "@/components/vivo-board";
import { displayName } from "@/lib/bracket/format";
import { prisma } from "@/lib/db";
import { raceLabel, raceToForMatch } from "@/lib/race";
import { loadBundle, placementRows } from "@/lib/tournament";
import { buildGroupsKnockout } from "@/lib/groups/engine";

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
  if (bundle.tournament.mode === "express") notFound();
  const names = new Map(bundle.tournament.players.map((player) => [player.id, displayName(player)]));
  const waiting = new Map(
    bundle.tournament.format === "groups_knockout"
      ? buildGroupsKnockout(bundle.tournament.bracketSize).map((match) => [match.key, [match.slot0Label, match.slot1Label] as const])
      : [],
  );
  const nameOf = (ref: string | null, bye: boolean, fallback = "Por definir") => {
    if (bye) return "Pase";
    if (!ref) return fallback;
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
      name0: nameOf(match.slot0PlayerId, match.slot0Bye, waiting.get(match.matchKey)?.[0]),
      name1: nameOf(match.slot1PlayerId, match.slot1Bye, waiting.get(match.matchKey)?.[1]),
      status: match.status,
      winner0: match.status === "done" && Boolean(match.winnerId) && match.winnerId === match.slot0PlayerId,
      winner1: match.status === "done" && Boolean(match.winnerId) && match.winnerId === match.slot1PlayerId,
      side: match.side,
      roundIndex: match.roundIndex,
      groupCode: match.groupCode,
      matchIndex: match.matchIndex,
    }));

  const roundMap = new Map<string, { order: number; note?: string; matches: typeof rows }>();
  for (const row of rows) {
    const title =
      row.side === "group"
        ? `Grupo ${row.groupCode ?? ""}`.trim()
        : row.side === "knockout" || row.side === "final"
          ? row.round
          : row.side === "losers"
            ? `Perdedores ${row.roundIndex + 1}`
            : row.side === "winners"
              ? row.round
              : "Final";
    const order = row.side === "group" ? (row.groupCode ?? "Z").charCodeAt(0) : 100 + row.roundIndex;
    const current = roundMap.get(title) ?? { order, matches: [] };
    current.matches.push(row);
    roundMap.set(title, current);
  }
  for (const [title, round] of roundMap) {
    round.matches.sort((a, b) => {
      const step = (key: string) => Number(key.match(/-M(\d)$/)?.[1] ?? 0);
      return step(a.key) - step(b.key) || a.matchIndex - b.matchIndex;
    });
    if (!title.startsWith("Grupo ")) continue;
    const code = title.replace("Grupo ", "");
    const first = bundle.tournament.matches.find((match) => match.matchKey === `G-${code}-M3`);
    const second = bundle.tournament.matches.find((match) => match.matchKey === `G-${code}-M5`);
    const label = (id: string | null | undefined, done: boolean) => (done && id ? names.get(id) ?? "Jugador" : "por definir");
    round.note = `1° ${label(first?.winnerId, first?.status === "done")} · 2° ${label(second?.winnerId, second?.status === "done")}`;
  }
  const rounds = [...roundMap.entries()]
    .sort((a, b) => a[1].order - b[1].order || a[0].localeCompare(b[0]))
    .map(([title, round]) => ({ title, note: round.note, matches: round.matches }));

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
      rounds={rounds}
      standings={standings}
      format={bundle.tournament.format}
    />
  );
}
