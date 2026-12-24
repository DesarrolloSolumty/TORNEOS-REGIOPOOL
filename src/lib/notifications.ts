import { displayName } from "@/lib/bracket/format";
import { prisma } from "@/lib/db";
import { emailSettings, escapeHtml, sendMail } from "@/lib/email";
import { appBaseUrl, scorerUrl } from "@/lib/lan";
import { raceToForMatch } from "@/lib/race";
import { queueOrder } from "@/lib/tables";

export type MatchAssignedNotice = {
  tournamentId: string;
  tournamentName: string;
  matchKey: string;
  label: string;
  tableNumber: string;
  scorerUrl: string;
  players: { name: string; phone: string | null; email: string | null }[];
};

export function isNearEnd(raceTo: number, scoreA: number, scoreB: number, remaining: number): boolean {
  if (remaining <= 0) return false;
  return raceTo - Math.max(scoreA, scoreB) <= remaining;
}

function button(href: string, label: string): string {
  return `<p><a href="${escapeHtml(href)}" style="display:inline-block;background:#147b45;color:#fff;text-decoration:none;padding:10px 16px;border-radius:999px;font-weight:700">${escapeHtml(label)}</a></p>`;
}

function wrap(title: string, body: string): string {
  return `<div style="font-family:Arial,sans-serif;color:#1c1915;line-height:1.45"><p style="color:#147b45;font-weight:700;letter-spacing:.08em">REGIO POOL TORNEOS</p><h1 style="font-size:22px">${escapeHtml(title)}</h1>${body}<p style="color:#6b645c;font-size:13px">Este aviso sale solo. Si ya estás en la mesa, ignóralo.</p></div>`;
}

export async function notifyMatchAssigned(notice: MatchAssignedNotice): Promise<void> {
  try {
    if (!emailSettings().enabled) return;
    const match = await prisma.match.findFirst({
      where: { tournamentId: notice.tournamentId, matchKey: notice.matchKey },
      include: { tournament: true },
    });
    if (!match?.tournament.emailNotificationsEnabled) return;
    const claimed = await prisma.match.updateMany({
      where: { id: match.id, assignedNotifiedAt: null },
      data: { assignedNotifiedAt: new Date() },
    });
    if (claimed.count !== 1) return;

    const players = await prisma.player.findMany({
      where: { id: { in: [match.slot0PlayerId, match.slot1PlayerId].filter((id): id is string => Boolean(id)) } },
    });
    const raceTo = raceToForMatch(match.tournament, match.side);
    const vivo = `${appBaseUrl()}/torneos/${notice.tournamentId}/vivo`;
    const marker = notice.scorerUrl || scorerUrl(match.scoreToken);

    for (const player of players) {
      if (!player.email) continue;
      const rival = players.find((item) => item.id !== player.id);
      const rivalName = rival ? displayName(rival) : "tu rival";
      const subject = `${notice.tournamentName}: mesa ${notice.tableNumber}, ${notice.label}`;
      const text = [
        `Hola ${displayName(player)}.`,
        `Tu partida de ${notice.tournamentName} ya tiene mesa.`,
        `Mesa ${notice.tableNumber}. Rival: ${rivalName}. Carrera a ${raceTo}.`,
        `Marcador: ${marker}`,
        `Vista en vivo: ${vivo}`,
      ].join("\n");
      const html = wrap(
        "Ya tienes mesa",
        `<p>Hola ${escapeHtml(displayName(player))}.</p><p><strong>${escapeHtml(notice.tournamentName)}</strong> · ${escapeHtml(notice.label)}</p><p>Mesa <strong>${escapeHtml(notice.tableNumber)}</strong>. Rival: <strong>${escapeHtml(rivalName)}</strong>. Carrera a ${raceTo}.</p>${button(marker, "Abrir marcador")}<p><a href="${escapeHtml(vivo)}">Ver el torneo en vivo</a></p>`,
      );
      await sendMail({ to: player.email, subject, text, html });
    }
  } catch (error) {
    console.error("Aviso de mesa:", error instanceof Error ? error.message : error);
  }
}

export async function checkAndSendPreAlerts(tournamentId: string): Promise<void> {
  try {
    if (!emailSettings().enabled) return;
    const tournament = await prisma.tournament.findUnique({
      where: { id: tournamentId },
      include: { matches: true, players: true },
    });
    if (!tournament?.emailNotificationsEnabled || tournament.preAlertGamesRemaining <= 0) return;

    const closing = tournament.matches.filter((match) => {
      if (match.status !== "live" || match.auto) return false;
      const raceTo = raceToForMatch(tournament, match.side);
      return isNearEnd(raceTo, match.score0 ?? 0, match.score1 ?? 0, tournament.preAlertGamesRemaining);
    }).length;
    if (closing === 0) return;

    const waiting = queueOrder(tournament.matches).filter((match) => !match.tableNumber);
    const targets = waiting.slice(0, closing);
    const vivo = `${appBaseUrl()}/torneos/${tournamentId}/vivo`;
    const names = new Map(tournament.players.map((player) => [player.id, player]));

    for (const target of targets) {
      const claimed = await prisma.match.updateMany({
        where: { id: target.id, preAlertNotifiedAt: null, tableNumber: null, status: "ready" },
        data: { preAlertNotifiedAt: new Date() },
      });
      if (claimed.count !== 1) continue;
      const row = tournament.matches.find((match) => match.id === target.id);
      if (!row) continue;
      const pair = [row.slot0PlayerId, row.slot1PlayerId]
        .map((id) => (id ? names.get(id) : null))
        .filter((player): player is NonNullable<typeof player> => Boolean(player));
      for (const player of pair) {
        if (!player.email) continue;
        const rival = pair.find((item) => item.id !== player.id);
        const rivalName = rival ? displayName(rival) : "tu rival";
        const subject = `${tournament.name}: tu partida contra ${rivalName} está por salir`;
        const text = [
          `Hola ${displayName(player)}.`,
          `Tu partida contra ${rivalName} (${row.label}) está por salir porque una mesa está a punto de liberarse.`,
          `Sigue el torneo: ${vivo}`,
        ].join("\n");
        const html = wrap(
          "Tu partida está por salir",
          `<p>Hola ${escapeHtml(displayName(player))}.</p><p>Tu partida contra <strong>${escapeHtml(rivalName)}</strong> (${escapeHtml(row.label)}) está por salir porque una mesa está a punto de liberarse.</p>${button(vivo, "Ver el torneo en vivo")}`,
        );
        await sendMail({ to: player.email, subject, text, html });
      }
    }
  } catch (error) {
    console.error("Pre-aviso:", error instanceof Error ? error.message : error);
  }
}
