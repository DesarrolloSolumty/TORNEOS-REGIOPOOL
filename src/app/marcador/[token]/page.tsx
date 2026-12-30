import { notFound } from "next/navigation";
import { ScorerPhone } from "@/components/scorer-phone";
import { prisma } from "@/lib/db";
import { displayName } from "@/lib/bracket/format";
import { raceToForMatch } from "@/lib/race";
import { elapsedMs } from "@/lib/tournament";

export const dynamic = "force-dynamic";

export default async function MarcadorPage({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  const match = await prisma.match.findUnique({ where: { scoreToken: token }, include: { tournament: true } });
  if (!match) notFound();
  if (match.tournament.mode === "express") notFound();
  const ids = [match.slot0PlayerId, match.slot1PlayerId].filter((id): id is string => Boolean(id));
  const players = await prisma.player.findMany({ where: { id: { in: ids } } });
  const nameOf = (id: string | null) => {
    const player = players.find((item) => item.id === id);
    return player ? displayName(player) : "Jugador";
  };
  return (
    <ScorerPhone
      token={token}
      initial={{
        label: match.label,
        mesa: match.tableNumber,
        raceTo: raceToForMatch(match.tournament, match.side),
        status: match.status,
        score0: match.score0 ?? 0,
        score1: match.score1 ?? 0,
        name0: nameOf(match.slot0PlayerId),
        name1: nameOf(match.slot1PlayerId),
        ready: Boolean(match.slot0PlayerId && match.slot1PlayerId && !match.slot0Bye && !match.slot1Bye && !match.auto),
        elapsedMs: elapsedMs(match),
        running: match.timerRunning,
      }}
    />
  );
}
