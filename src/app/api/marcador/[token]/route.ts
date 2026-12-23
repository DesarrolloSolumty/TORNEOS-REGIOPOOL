import { elapsedMs } from "@/lib/tournament";
import { bumpScore, finishFromScorer, startFromScorer } from "@/lib/scorer";
import { prisma } from "@/lib/db";
import { displayName } from "@/lib/bracket/format";
import { raceToForMatch } from "@/lib/race";

export const dynamic = "force-dynamic";

async function payload(token: string) {
  const match = await prisma.match.findUnique({
    where: { scoreToken: token },
    include: { tournament: true },
  });
  if (!match) return null;
  const ids = [match.slot0PlayerId, match.slot1PlayerId].filter((id): id is string => Boolean(id));
  const players = await prisma.player.findMany({ where: { id: { in: ids } } });
  const nameOf = (id: string | null) => {
    const player = players.find((item) => item.id === id);
    return player ? displayName(player) : "Jugador";
  };
  return {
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
    revision: match.tournament.revision,
  };
}

export async function GET(_request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const body = await payload(token);
  if (!body) return Response.json({ error: "Ese marcador no existe." }, { status: 404 });
  return Response.json(body);
}

export async function POST(request: Request, context: { params: Promise<{ token: string }> }) {
  const { token } = await context.params;
  const input = (await request.json()) as { action?: string; slot?: number; delta?: number };
  try {
    if (input.action === "start") await startFromScorer(token);
    else if (input.action === "finish") await finishFromScorer(token);
    else if (input.action === "bump" && (input.slot === 0 || input.slot === 1) && (input.delta === 1 || input.delta === -1)) {
      await bumpScore(token, input.slot, input.delta);
    } else return Response.json({ error: "Acción no válida." }, { status: 400 });
  } catch (error) {
    return Response.json({ error: error instanceof Error ? error.message : "No se pudo anotar." }, { status: 400 });
  }
  const body = await payload(token);
  return Response.json(body);
}
