import { BYE, displayName, formatPlace } from "@/lib/bracket";
import { scorerUrl } from "@/lib/lan";
import { elapsedMs, loadBundle, placementRows, type TournamentBundle } from "@/lib/tournament";
import type { MatchCardView, PersonView, PrizeRowView, RoundView, StandingView } from "@/lib/view";

function person(
  ref: string | null,
  names: Map<string, { name: string; nickname: string | null }>,
  score: number | null,
  winnerId: string | null,
  waiting = "Por definir",
): PersonView {
  if (ref === BYE) {
    return { id: null, name: "Pase", score: null, winner: false, bye: true, pending: false };
  }
  if (!ref) return { id: null, name: waiting, score: null, winner: false, bye: false, pending: true };
  const player = names.get(ref);
  return {
    id: ref,
    name: player ? displayName(player) : "Jugador",
    score,
    winner: winnerId === ref,
    bye: false,
    pending: false,
  };
}

function cardsFor(bundle: TournamentBundle, ids: string[]): MatchCardView[] {
  const names = new Map(bundle.tournament.players.map((player) => [player.id, player]));
  const rows = new Map(bundle.tournament.matches.map((row) => [row.matchKey, row]));
  return ids.map((id) => {
    const node = bundle.def.byId[id];
    const row = rows.get(id);
    const runtime = bundle.state.matches[id];
    const status = row?.auto
      ? "bye"
      : row?.status === "done"
        ? "done"
        : row?.status === "live"
          ? "live"
          : runtime?.status === "ready"
            ? "ready"
            : "pending";
    const showScore = status === "done" || status === "live";
    return {
      id: row?.id ?? id,
      matchKey: id,
      href: `/torneos/${bundle.tournament.id}/partidos/${id}`,
      label: node.label,
      columnLabel: node.columnLabel,
      dropLabel: node.dropLabel,
      status,
      tableNumber: row?.tableNumber ?? null,
      players: [
        person(runtime?.players[0] ?? null, names, showScore ? runtime?.scores[0] ?? null : null, runtime?.winnerId ?? null, node.slotLabels?.[0]),
        person(runtime?.players[1] ?? null, names, showScore ? runtime?.scores[1] ?? null : null, runtime?.winnerId ?? null, node.slotLabels?.[1]),
      ],
      timer: row && status === "live" ? { elapsedMs: elapsedMs(row), running: row.timerRunning } : null,
      durationMs: row?.status === "done" ? row.durationMs : null,
      side: node.side,
      roundIndex: node.roundIndex,
      matchIndex: node.index,
      scorerUrl: null,
      qrDataUrl: null,
      tournamentName: bundle.tournament.name,
      assignedNotified: Boolean(row?.assignedNotifiedAt),
      preAlertNotified: Boolean(row?.preAlertNotifiedAt),
      tableAssignedAt: row?.tableAssignedAt?.toISOString() ?? null,
      announceNonce: row?.announceNonce ?? 0,
      noShowToleranceMin: bundle.tournament.noShowToleranceMin,
      score0: row?.score0 ?? null,
      score1: row?.score1 ?? null,
      contacts: [runtime?.players[0] ?? null, runtime?.players[1] ?? null].map((ref) => {
        const player = ref && ref !== BYE ? bundle.tournament.players.find((item) => item.id === ref) : null;
        return {
          name: player ? displayName(player) : "Jugador",
          phone: player?.phone ?? null,
          email: player?.email ?? null,
        };
      }),
    };
  });
}

function attachScorer(cards: MatchCardView[], rows: Map<string, { scoreToken: string | null }>, hide: boolean) {
  for (const card of cards) {
    if (hide) continue;
    if (card.status !== "live" && card.status !== "ready") continue;
    const token = rows.get(card.matchKey)?.scoreToken;
    if (!token) continue;
    card.scorerUrl = scorerUrl(token);
  }
}

export async function presentTournament(tournamentId: string) {
  const bundle = await loadBundle(tournamentId);
  if (!bundle) return null;
  const roundsOf = (rounds: TournamentBundle["def"]["winnersRounds"]): RoundView[] =>
    rounds.map((round) => ({
      title: round.title,
      subtitle: round.subtitle,
      matches: cardsFor(bundle, round.matchIds),
    }));

  const all = cardsFor(
    bundle,
    bundle.def.matches.map((node) => node.id),
  );
  const names = new Map(bundle.tournament.players.map((player) => [player.id, player]));
  const seeds = new Map(bundle.tournament.players.map((player) => [player.id, player.bracketNumber ?? player.seed]));
  const standingViews: StandingView[] = placementRows(bundle).map((row) => {
    const player = names.get(row.playerId);
    return {
      playerId: row.playerId,
      name: player ? displayName(player) : "Jugador",
      seed: seeds.get(row.playerId) ?? 99,
      from: row.from,
      to: row.to,
      kind: row.kind,
      label: row.kind === "active" ? "En juego" : formatPlace(row.from, row.to),
    };
  });
  standingViews.sort((a, b) => {
    if (a.kind === "active" && b.kind !== "active") return 1;
    if (b.kind === "active" && a.kind !== "active") return -1;
    if (a.from !== b.from) return a.from - b.from;
    return a.seed - b.seed;
  });

  const band = (from: number, to: number) =>
    standingViews.filter((row) => row.kind !== "active" && row.from === from && row.to === to);

  const prizeRows: PrizeRowView[] = bundle.tournament.prizes.map((prize) => {
    let group: StandingView[] = [];
    if (prize.position === 1) group = band(1, 1);
    else if (prize.position === 2) group = band(2, 2);
    else if (prize.position === 3) group = band(3, 3);
    else if (prize.position === 4) group = band(4, 4);
    else if (prize.position === 5 || prize.position === 6) group = band(5, 6);
    else group = band(7, 8);
    const offset = prize.position === 6 || prize.position === 8 ? 1 : prize.position === 5 || prize.position === 7 ? 0 : 0;
    const picked = prize.position >= 5 ? group[offset] : group[0];
    return {
      position: prize.position,
      amount: prize.amount,
      players: picked ? [{ name: picked.name, label: picked.label }] : [],
    };
  });

  const tokenRows = new Map(bundle.tournament.matches.map((row) => [row.matchKey, { scoreToken: row.scoreToken }]));
  const winners = roundsOf(bundle.def.winnersRounds);
  const losers = roundsOf(bundle.def.losersRounds);
  const groups =
    bundle.tournament.format === "groups_knockout"
      ? [...new Set(bundle.tournament.matches.map((match) => match.groupCode).filter((code): code is string => Boolean(code)))]
          .sort()
          .map((code) => {
            const ids = ["M1", "M2", "M3", "M4", "M5"].map((step) => `G-${code}-${step}`);
            const matches = cardsFor(bundle, ids);
            const first = bundle.state.matches[`G-${code}-M3`];
            const second = bundle.state.matches[`G-${code}-M5`];
            const nameOf = (id: string | null | undefined) => {
              if (!id || id === BYE) return null;
              const player = names.get(id);
              return player ? displayName(player) : null;
            };
            return {
              code,
              matches,
              first: first?.status === "complete" ? nameOf(first.winnerId) : null,
              second: second?.status === "complete" ? nameOf(second.winnerId) : null,
            };
          })
      : [];
  const grand = cardsFor(bundle, [bundle.def.grandFinalId, bundle.def.resetFinalId]);
  attachScorer(
    [...all, ...winners.flatMap((round) => round.matches), ...losers.flatMap((round) => round.matches), ...grand, ...groups.flatMap((group) => group.matches)],
    tokenRows,
    bundle.tournament.mode === "express",
  );

  const timed = all.filter((match) => match.status === "done" && match.durationMs != null);
  const averageMs = timed.length ? timed.reduce((sum, match) => sum + (match.durationMs ?? 0), 0) / timed.length : null;

  return {
    bundle,
    winners,
    losers,
    grand,
    groups,
    live: all.filter((match) => match.status === "live"),
    ready: all
      .filter((match) => match.status === "ready")
      .sort((a, b) => {
        const side = (value: string) => (value === "winners" ? 0 : value === "losers" ? 1 : 2);
        return a.roundIndex - b.roundIndex || side(a.side) - side(b.side) || a.matchIndex - b.matchIndex;
      }),
    done: all
      .filter((match) => match.status === "done")
      .sort((a, b) => {
        const ar = bundle.tournament.matches.find((row) => row.matchKey === a.matchKey)?.finishedAt?.getTime() ?? 0;
        const br = bundle.tournament.matches.find((row) => row.matchKey === b.matchKey)?.finishedAt?.getTime() ?? 0;
        return br - ar;
      }),
    byes: all.filter((match) => match.status === "bye").length,
    standings: standingViews,
    prizeRows,
    averageMs,
  };
}
