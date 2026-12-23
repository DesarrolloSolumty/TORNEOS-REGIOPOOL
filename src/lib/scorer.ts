import { prisma } from "./db";
import { checkAndSendPreAlerts } from "./notifications";
import { raceToForMatch, winnerSide } from "./race";
import { saveResult, startTimer } from "./tournament";

async function matchByToken(token: string) {
  const match = await prisma.match.findUnique({
    where: { scoreToken: token },
    include: { tournament: true },
  });
  if (!match) throw new Error("Ese marcador no existe.");
  return match;
}

export async function touchRevision(tournamentId: string) {
  await prisma.tournament.update({
    where: { id: tournamentId },
    data: { revision: { increment: 1 } },
  });
}

export async function bumpScore(token: string, slot: 0 | 1, delta: 1 | -1) {
  const match = await matchByToken(token);
  if (match.auto || match.status === "done") throw new Error("Ese partido ya no se anota.");
  if (match.status !== "live" && match.status !== "ready") throw new Error("La partida todavía no está lista.");
  if (!match.slot0PlayerId || !match.slot1PlayerId || match.slot0Bye || match.slot1Bye) {
    throw new Error("Faltan los dos jugadores.");
  }
  const column = slot === 0 ? "score0" : "score1";
  const raceTo = raceToForMatch(match.tournament, match.side);
  await prisma.$executeRawUnsafe(
    `UPDATE "Match" SET "${column}" = GREATEST(0, LEAST($1, COALESCE("${column}", 0) + $2)) WHERE "id" = $3 AND "status" <> 'done'`,
    raceTo,
    delta,
    match.id,
  );
  await touchRevision(match.tournamentId);
  void checkAndSendPreAlerts(match.tournamentId);
  return prisma.match.findUniqueOrThrow({ where: { id: match.id } });
}

export async function startFromScorer(token: string) {
  const match = await matchByToken(token);
  if (match.auto || match.status === "done") throw new Error("Ese partido ya terminó.");
  if (!match.slot0PlayerId || !match.slot1PlayerId || match.slot0Bye || match.slot1Bye) {
    throw new Error("Faltan los dos jugadores.");
  }
  if (match.score0 == null || match.score1 == null) {
    await prisma.match.update({
      where: { id: match.id },
      data: { score0: match.score0 ?? 0, score1: match.score1 ?? 0 },
    });
  }
  await startTimer(match.tournamentId, match.matchKey);
  await touchRevision(match.tournamentId);
  return prisma.match.findUniqueOrThrow({ where: { id: match.id } });
}

export async function finishFromScorer(token: string) {
  const match = await matchByToken(token);
  if (match.auto || match.status === "done") throw new Error("Ese partido ya terminó.");
  const left = match.score0 ?? 0;
  const right = match.score1 ?? 0;
  const raceTo = raceToForMatch(match.tournament, match.side);
  const side = winnerSide(left, right, raceTo);
  const winnerId = side === 0 ? match.slot0PlayerId : side === 1 ? match.slot1PlayerId : null;
  if (!winnerId) throw new Error("Nadie ha llegado a la carrera.");
  await saveResult(match.tournamentId, match.matchKey, winnerId, [left, right], match.tableNumber);
  return prisma.match.findUniqueOrThrow({ where: { id: match.id } });
}
