import { Prisma, type Match, type Player, type Tournament } from "@prisma/client";
import {
  BYE,
  blankState,
  canEditResult,
  clearResult,
  createState,
  generateBracket,
  isBracketSize,
  recordResult,
  standings,
  updateScores,
  type BracketDefinition,
  type BracketState,
  type RuntimeMatch,
} from "./bracket";
import { prisma } from "./db";
import { checkBracketNumber, playersMissingNumber } from "./bracket-number";
import { notifyMatchAssigned } from "./notifications";
import { raceToForMatch } from "./race";
import { checkEmail, planTableAssignments } from "./tables";
import { scorerUrl } from "./lan";
import { displayName } from "./bracket/format";
import { newScoreToken } from "./tokens";
import {
  buildGroupsKnockout,
  championOf,
  groupStandings,
  replayGroups,
  seatGroups,
  type GroupMatch,
} from "./groups/engine";
import { buildSingleElimination, replaySingle, seatSingle } from "./single/engine";
import type { BracketSize, MatchNode, Side } from "./bracket/types";

export type TournamentBundle = {
  tournament: Tournament & { players: Player[]; matches: Match[]; prizes: { id: string; position: number; amount: number | null }[] };
  def: BracketDefinition;
  state: BracketState;
};

function refOf(playerId: string | null, bye: boolean): string | null {
  if (bye) return BYE;
  return playerId;
}

function partsOf(ref: string | null): { playerId: string | null; bye: boolean } {
  if (ref === BYE) return { playerId: null, bye: true };
  return { playerId: ref, bye: false };
}

export function elapsedMs(
  row: {
    status: string;
    durationMs: number | null;
    timerAccumulatedMs: number;
    timerRunning: boolean;
    timerStartedAt: Date | null;
  },
  now = Date.now(),
): number {
  if (row.status === "done" && row.durationMs != null) return row.durationMs;
  let ms = row.timerAccumulatedMs;
  if (row.timerRunning && row.timerStartedAt) ms += now - row.timerStartedAt.getTime();
  return Math.max(0, ms);
}

function runtimeFromRow(row: Match): RuntimeMatch {
  const match: RuntimeMatch = {
    players: [refOf(row.slot0PlayerId, row.slot0Bye), refOf(row.slot1PlayerId, row.slot1Bye)],
    scores: [row.score0, row.score1],
    winnerId: row.winnerBye ? BYE : row.winnerId,
    auto: row.auto,
    status: "pending",
  };
  if (match.winnerId) match.status = "complete";
  else if (match.players[0] && match.players[1]) match.status = "ready";
  return match;
}

export async function loadBundle(tournamentId: string): Promise<TournamentBundle | null> {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: {
      players: { orderBy: { seed: "asc" } },
      matches: true,
      prizes: { orderBy: { position: "asc" } },
    },
  });
  if (!tournament) return null;
  if (!isBracketSize(tournament.bracketSize)) throw new Error("Tamaño de cuadro no válido.");
  if (tournament.format === "groups_knockout") return groupsBundle(tournament);
  if (tournament.format === "single_elimination") return singleBundle(tournament);
  const def = generateBracket(tournament.bracketSize);
  const state = blankState(def, tournament.resetFinal);
  state.resetTriggered = tournament.resetTriggered;
  state.championId = tournament.championId;
  for (const row of tournament.matches) {
    if (!state.matches[row.matchKey]) continue;
    state.matches[row.matchKey] = runtimeFromRow(row);
  }
  return { tournament, def, state };
}

function slotRef(playerId: string | null, bye: boolean): string | null {
  if (bye) return BYE;
  return playerId;
}

function groupsFromRows(tournament: TournamentBundle["tournament"]): GroupMatch[] {
  const matches = buildGroupsKnockout(tournament.bracketSize);
  if (tournament.matches.length === 0) return matches;
  for (const match of matches) {
    const row = tournament.matches.find((item) => item.matchKey === match.key);
    if (!row) continue;
    match.slot0 = slotRef(row.slot0PlayerId, row.slot0Bye);
    match.slot1 = slotRef(row.slot1PlayerId, row.slot1Bye);
    match.score0 = row.score0;
    match.score1 = row.score1;
    match.winnerId = row.winnerBye ? BYE : row.winnerId;
    match.auto = row.auto;
    match.status = match.winnerId ? "done" : match.slot0 && match.slot1 ? "ready" : "pending";
  }
  return matches;
}

function definitionFromGroups(size: BracketSize, matches: GroupMatch[]): BracketDefinition {
  const nodes: MatchNode[] = matches.map((match) => ({
    id: match.key,
    side: match.side as Side,
    roundIndex: match.roundIndex,
    roundCode: match.groupCode ?? match.columnLabel,
    index: match.matchIndex,
    label: match.label,
    columnLabel: match.columnLabel,
    sources: [{ kind: "seed" }, { kind: "seed" }],
    winnerTo: match.winnerTo ? { matchId: match.winnerTo.key, slot: match.winnerTo.slot } : null,
    loserTo: match.loserTo ? { matchId: match.loserTo.key, slot: match.loserTo.slot } : null,
    eliminatesToPlace: null,
    dropLabel: null,
    slotLabels: [match.slot0Label, match.slot1Label],
  }));
  const byId = Object.fromEntries(nodes.map((node) => [node.id, node]));
  const knockout = matches.filter((match) => match.bracket === "knockout");
  const rounds = [...new Set(knockout.map((match) => match.roundIndex))].sort((a, b) => a - b);
  return {
    size,
    matches: nodes,
    byId,
    winnersRounds: rounds.map((roundIndex) => {
      const roundMatches = knockout.filter((match) => match.roundIndex === roundIndex);
      return {
        side: "winners" as const,
        roundIndex,
        title: roundMatches[0]?.columnLabel ?? "Eliminación",
        subtitle: null,
        matchIds: roundMatches.map((match) => match.key),
      };
    }),
    losersRounds: [],
    grandFinalId: "K-F",
    resetFinalId: "K-F",
    losersFinalId: "K-F",
    winnersFinalId: "K-F",
  };
}

function stateFromGroups(matches: GroupMatch[], tournament: TournamentBundle["tournament"]): BracketState {
  const state: BracketState = { matches: {}, resetFinal: false, resetTriggered: false, championId: tournament.championId };
  for (const match of matches) {
    state.matches[match.key] = {
      players: [match.slot0, match.slot1],
      scores: [match.score0, match.score1],
      winnerId: match.winnerId,
      auto: match.auto,
      status: match.status === "done" ? "complete" : match.status === "ready" ? "ready" : "pending",
    };
  }
  return state;
}

function singleFromRows(tournament: TournamentBundle["tournament"]): GroupMatch[] {
  const matches = buildSingleElimination(tournament.bracketSize);
  if (tournament.matches.length === 0) return matches;
  for (const match of matches) {
    const row = tournament.matches.find((item) => item.matchKey === match.key);
    if (!row) continue;
    match.slot0 = slotRef(row.slot0PlayerId, row.slot0Bye);
    match.slot1 = slotRef(row.slot1PlayerId, row.slot1Bye);
    match.score0 = row.score0;
    match.score1 = row.score1;
    match.winnerId = row.winnerBye ? BYE : row.winnerId;
    match.auto = row.auto;
    match.status = match.winnerId ? "done" : match.slot0 && match.slot1 ? "ready" : "pending";
  }
  return matches;
}

function singleBundle(tournament: TournamentBundle["tournament"]): TournamentBundle {
  const matches = singleFromRows(tournament);
  return {
    tournament,
    def: definitionFromGroups(tournament.bracketSize as 8 | 16 | 32 | 64, matches),
    state: stateFromGroups(matches, tournament),
  };
}

function groupsBundle(tournament: TournamentBundle["tournament"]): TournamentBundle {
  if (!isBracketSize(tournament.bracketSize)) throw new Error("Tamaño de cuadro no válido.");
  const matches = groupsFromRows(tournament);
  return {
    tournament,
    def: definitionFromGroups(tournament.bracketSize, matches),
    state: stateFromGroups(matches, tournament),
  };
}

function humanResults(rows: Match[], except?: string) {
  return rows
    .filter((row) => row.matchKey !== except && row.status === "done" && !row.auto && row.winnerId)
    .map((row) => ({
      key: row.matchKey,
      winnerId: row.winnerId as string,
      scores: [row.score0 ?? 0, row.score1 ?? 0] as [number, number],
    }));
}

function groupChangeBlocked(rows: Match[], next: GroupMatch[], matchKey: string): string | null {
  for (const row of rows) {
    if (row.matchKey === matchKey || row.auto) continue;
    if (row.status !== "live" && row.status !== "done") continue;
    const match = next.find((item) => item.key === row.matchKey);
    const left = slotRef(row.slot0PlayerId, row.slot0Bye);
    const right = slotRef(row.slot1PlayerId, row.slot1Bye);
    if (!match || match.slot0 !== left || match.slot1 !== right) {
      return "No se puede cambiar el ganador: un partido siguiente ya empezó.";
    }
  }
  return null;
}

export type GroupPersistRow = {
  slot0PlayerId: string | null;
  slot0Bye: boolean;
  slot1PlayerId: string | null;
  slot1Bye: boolean;
  score0: number | null;
  score1: number | null;
  winnerId: string | null;
  winnerBye: boolean;
  auto: boolean;
  status: string;
  durationMs: number | null;
  finishedAt: Date | null;
  timerRunning: boolean;
  timerStartedAt: Date | null;
  timerAccumulatedMs: number;
};

export function groupMatchPatch(row: GroupPersistRow, match: GroupMatch, now = new Date()) {
  const left = partsOf(match.slot0);
  const right = partsOf(match.slot1);
  const winner = partsOf(match.winnerId);
  const done = match.status === "done";
  const keepLive = !done && row.status === "live" && match.status === "ready";
  const samePlayers =
    row.slot0PlayerId === left.playerId &&
    row.slot0Bye === left.bye &&
    row.slot1PlayerId === right.playerId &&
    row.slot1Bye === right.bye;
  const sameResult =
    row.winnerId === (done ? winner.playerId : null) &&
    row.winnerBye === (done ? winner.bye : false) &&
    row.auto === match.auto;
  const sameScores = keepLive || (!done && match.score0 == null && match.score1 == null)
    ? true
    : row.score0 === match.score0 && row.score1 === match.score1;
  const same = samePlayers && sameResult && sameScores;
  if (same && (done ? row.status === "done" : row.status !== "done")) return null;

  const finishing = done && row.status !== "done";
  const hadTimer = row.timerRunning || row.timerAccumulatedMs > 0;
  const duration = finishing ? (hadTimer ? elapsedMs(row, now.getTime()) : null) : done ? row.durationMs : null;
  const resetTimer = !done && !keepLive;
  return {
    slot0PlayerId: left.playerId,
    slot0Bye: left.bye,
    slot1PlayerId: right.playerId,
    slot1Bye: right.bye,
    score0: done || keepLive || row.status === "live" ? match.score0 ?? row.score0 : match.score0,
    score1: done || keepLive || row.status === "live" ? match.score1 ?? row.score1 : match.score1,
    winnerId: done ? winner.playerId : null,
    winnerBye: done ? winner.bye : false,
    auto: match.auto,
    status: done ? "done" : keepLive ? "live" : match.status,
    durationMs: duration,
    finishedAt: finishing ? now : done ? row.finishedAt : null,
    timerRunning: finishing || resetTimer ? false : row.timerRunning,
    timerStartedAt: finishing || resetTimer ? null : row.timerStartedAt,
    timerAccumulatedMs: finishing ? (duration ?? 0) : resetTimer ? 0 : row.timerAccumulatedMs,
  };
}

async function persistGroups(tournamentId: string, rows: Match[], next: GroupMatch[], tx: Prisma.TransactionClient) {
  const byKey = new Map(rows.map((row) => [row.matchKey, row]));
  for (const match of next) {
    const row = byKey.get(match.key);
    if (!row) continue;
    const data = groupMatchPatch(row, match);
    if (!data) continue;
    await tx.match.update({
      where: { id: row.id },
      data,
    });
  }
  const championId = championOf(next);
  await tx.tournament.update({
    where: { id: tournamentId },
    data: {
      championId,
      status: championId ? "done" : "active",
      revision: { increment: 1 },
    },
  });
}

function matchData(nodeId: string, node: BracketDefinition["matches"][number], runtime: RuntimeMatch, row?: Match) {
  const left = partsOf(runtime.players[0]);
  const right = partsOf(runtime.players[1]);
  const winner = partsOf(runtime.winnerId);
  const base = {
    slot0PlayerId: left.playerId,
    slot0Bye: left.bye,
    slot1PlayerId: right.playerId,
    slot1Bye: right.bye,
    auto: runtime.auto,
    winnerId: runtime.status === "complete" ? winner.playerId : null,
    winnerBye: runtime.status === "complete" ? winner.bye : false,
  };

  if (runtime.status === "complete") {
    const finishing = !row || row.status !== "done";
    const hadTimer = !!row && (row.timerRunning || row.timerAccumulatedMs > 0);
    const duration = finishing ? (hadTimer && row ? elapsedMs(row) : null) : row?.durationMs ?? null;
    return {
      ...base,
      score0: runtime.scores[0],
      score1: runtime.scores[1],
      status: "done" as const,
      durationMs: duration,
      finishedAt: finishing ? new Date() : row?.finishedAt ?? new Date(),
      timerRunning: finishing ? false : row?.timerRunning ?? false,
      timerStartedAt: finishing ? null : row?.timerStartedAt ?? null,
      timerAccumulatedMs: finishing ? (duration ?? 0) : row?.timerAccumulatedMs ?? 0,
      matchKey: nodeId,
      side: node.side,
      roundIndex: node.roundIndex,
      roundCode: node.roundCode,
      matchIndex: node.index,
      label: node.label,
      columnLabel: node.columnLabel,
    };
  }

  const undone = row?.status === "done";
  const timerOn = !!row && !undone && (row.timerRunning || row.timerAccumulatedMs > 0 || row.status === "live");
  return {
    ...base,
    score0: undone ? null : row?.score0 ?? null,
    score1: undone ? null : row?.score1 ?? null,
    status: timerOn && runtime.status === "ready" ? "live" : runtime.status,
    durationMs: undone ? null : row?.durationMs ?? null,
    finishedAt: undone ? null : row?.finishedAt ?? null,
    timerRunning: undone ? false : row?.timerRunning ?? false,
    timerStartedAt: undone ? null : row?.timerStartedAt ?? null,
    timerAccumulatedMs: undone ? 0 : row?.timerAccumulatedMs ?? 0,
    tableNumber: row?.tableNumber ?? null,
    matchKey: nodeId,
    side: node.side,
    roundIndex: node.roundIndex,
    roundCode: node.roundCode,
    matchIndex: node.index,
    label: node.label,
    columnLabel: node.columnLabel,
  };
}

async function persist(bundle: TournamentBundle, before: BracketState, tx: Prisma.TransactionClient = prisma) {
  const rows = new Map(bundle.tournament.matches.map((row) => [row.matchKey, row]));
  for (const node of bundle.def.matches) {
    const prev = before.matches[node.id];
    const next = bundle.state.matches[node.id];
    const row = rows.get(node.id);
    if (!row || !prev || !next) continue;
    const samePlayers = prev.players[0] === next.players[0] && prev.players[1] === next.players[1];
    const sameWinner = prev.winnerId === next.winnerId && prev.status === next.status;
    const sameScores = prev.scores[0] === next.scores[0] && prev.scores[1] === next.scores[1];
    if (samePlayers && sameWinner && sameScores && prev.auto === next.auto) continue;
    const data = matchData(node.id, node, next, row);
    await tx.match.update({
      where: { id: row.id },
      data: {
        slot0PlayerId: data.slot0PlayerId,
        slot0Bye: data.slot0Bye,
        slot1PlayerId: data.slot1PlayerId,
        slot1Bye: data.slot1Bye,
        score0: data.score0,
        score1: data.score1,
        winnerId: data.winnerId,
        winnerBye: data.winnerBye,
        auto: data.auto,
        status: data.status,
        durationMs: data.durationMs,
        finishedAt: data.finishedAt,
        timerRunning: data.timerRunning,
        timerStartedAt: data.timerStartedAt,
        timerAccumulatedMs: data.timerAccumulatedMs,
      },
    });
  }
  await tx.tournament.update({
    where: { id: bundle.tournament.id },
      data: {
        championId: bundle.state.championId,
        resetTriggered: bundle.state.resetTriggered,
        status: bundle.state.championId ? "done" : "active",
        revision: { increment: 1 },
      },
  });
}

function startedKeys(matches: Match[], except?: string): Set<string> {
  const keys = new Set<string>();
  for (const row of matches) {
    if (row.matchKey === except || row.status === "done" || row.auto) continue;
    if (row.timerRunning || row.timerAccumulatedMs > 0 || row.status === "live") keys.add(row.matchKey);
  }
  return keys;
}

function assertScores(raceTo: number, scores: [number, number], players: [string, string], winnerId: string) {
  const [left, right] = scores;
  if (!Number.isInteger(left) || !Number.isInteger(right) || left < 0 || right < 0 || left > 99 || right > 99) {
    throw new Error("El marcador tiene que ser un entero entre 0 y 99.");
  }
  const leftReached = left >= raceTo;
  const rightReached = right >= raceTo;
  if (leftReached && !rightReached && winnerId !== players[0]) {
    throw new Error("Quien llegó a la carrera es el ganador.");
  }
  if (rightReached && !leftReached && winnerId !== players[1]) {
    throw new Error("Quien llegó a la carrera es el ganador.");
  }
  if (leftReached && rightReached && left !== right) {
    const leader = left > right ? players[0] : players[1];
    if (winnerId !== leader) throw new Error("Gana quien tiene más puntos.");
  }
}

export async function createTournament(input: {
  name: string;
  date: string;
  venue: string;
  modality: string;
  raceTo: number;
  losersRaceTo?: number | null;
  finalRaceTo?: number | null;
  tableCount?: number | null;
  autoAssignTables?: boolean;
  emailNotificationsEnabled?: boolean;
  preAlertGamesRemaining?: number;
  bracketSize: number;
  resetFinal: boolean;
  format?: string;
  mode?: string;
  raceToGroups?: number | null;
  raceToKnockout?: number | null;
}) {
  const format = input.format === "groups_knockout" ? "groups_knockout" : input.format === "single_elimination" ? "single_elimination" : "double_elimination";
  const mode = input.mode === "express" ? "express" : "full";
  if (format === "single_elimination") {
    if (input.bracketSize !== 8 && input.bracketSize !== 16 && input.bracketSize !== 32) {
      throw new Error("La eliminación directa es de 8, 16 o 32.");
    }
  } else if (!isBracketSize(input.bracketSize) || input.bracketSize === 8) {
    throw new Error("El cuadro tiene que ser de 16, 32 o 64.");
  }
  return prisma.tournament.create({
    data: {
      name: input.name,
      date: input.date,
      venue: input.venue,
      modality: input.modality,
      raceTo: input.raceTo,
      losersRaceTo: format === "groups_knockout" ? null : input.losersRaceTo ?? null,
      finalRaceTo: input.finalRaceTo ?? null,
      format,
      mode,
      raceToGroups: format === "groups_knockout" ? input.raceToGroups ?? null : null,
      raceToKnockout: format === "groups_knockout" ? input.raceToKnockout ?? null : null,
      tableCount: input.tableCount ?? null,
      autoAssignTables: input.autoAssignTables ?? true,
      emailNotificationsEnabled: mode === "express" ? false : input.emailNotificationsEnabled ?? true,
      preAlertGamesRemaining: input.preAlertGamesRemaining ?? 1,
      bracketSize: input.bracketSize,
      resetFinal: format === "groups_knockout" || format === "single_elimination" ? false : input.resetFinal,
      prizes: { create: Array.from({ length: 8 }, (_, index) => ({ position: index + 1 })) },
    },
  });
}

export async function updateTournamentDetails(
  tournamentId: string,
  input: {
    name: string;
    date: string;
    venue: string;
    modality: string;
    raceTo: number;
    losersRaceTo: number | null;
    finalRaceTo: number | null;
    tableCount: number | null;
    autoAssignTables: boolean;
    emailNotificationsEnabled: boolean;
    preAlertGamesRemaining: number;
    raceToGroups?: number | null;
    raceToKnockout?: number | null;
    noShowToleranceMin?: number;
  },
) {
  await prisma.tournament.update({ where: { id: tournamentId }, data: input });
}

export async function assignAvailableTables(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { matches: true, players: true },
  });
  if (!tournament || tournament.status === "draft") return;
  const plan = planTableAssignments(tournament.tableCount, tournament.autoAssignTables, tournament.matches);
  if (plan.length === 0) return;
  const now = new Date();
  await prisma.$transaction(
    plan.map((item) =>
      prisma.match.update({
        where: { id: item.matchId },
        data: {
          tableNumber: item.tableNumber,
          status: "live",
          timerRunning: true,
          timerStartedAt: now,
          tableAssignedAt: now,
          queuedAt: null,
          score0: 0,
          score1: 0,
        },
      }),
    ),
  );
  await prisma.tournament.update({ where: { id: tournamentId }, data: { revision: { increment: 1 } } });
  const names = new Map(tournament.players.map((player) => [player.id, player]));
  for (const item of plan) {
    const match = tournament.matches.find((row) => row.id === item.matchId);
    if (!match) continue;
    const players = [match.slot0PlayerId, match.slot1PlayerId]
      .map((id) => (id ? names.get(id) : null))
      .filter((player): player is NonNullable<typeof player> => Boolean(player))
      .map((player) => ({ name: displayName(player), phone: player.phone, email: player.email }));
    void notifyMatchAssigned({
      tournamentId,
      tournamentName: tournament.name,
      matchKey: match.matchKey,
      label: match.label,
      tableNumber: item.tableNumber,
      scorerUrl: scorerUrl(match.scoreToken),
      players,
    });
  }
}

export async function deleteTournament(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId }, select: { id: true } });
  if (!tournament) throw new Error("No está el torneo.");
  await prisma.tournament.delete({ where: { id: tournamentId } });
}

export async function setBracketSize(tournamentId: string, bracketSize: number) {
  if (!isBracketSize(bracketSize) || bracketSize === 8) throw new Error("El cuadro tiene que ser de 16, 32 o 64.");
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { _count: { select: { players: true } } },
  });
  if (!tournament) throw new Error("No está el torneo.");
  if (tournament.status !== "draft") throw new Error("El cuadro ya está armado.");
  if (tournament._count.players > bracketSize) throw new Error("Hay más jugadores que lugares en ese cuadro.");
  const overflow = await prisma.player.findFirst({
    where: { tournamentId, bracketNumber: { gt: bracketSize } },
    orderBy: { bracketNumber: "asc" },
  });
  if (overflow?.bracketNumber) {
    throw new Error(`El número ${overflow.bracketNumber} de ${overflow.name} no cabe en un cuadro de ${bracketSize}.`);
  }
  await prisma.tournament.update({ where: { id: tournamentId }, data: { bracketSize } });
}

export async function setResetFinal(tournamentId: string, resetFinal: boolean) {
  const bundle = await loadBundle(tournamentId);
  if (!bundle) throw new Error("No está el torneo.");
  if (bundle.state.matches.GF?.status === "complete") throw new Error("La final ya se jugó.");
  await prisma.tournament.update({ where: { id: tournamentId }, data: { resetFinal } });
}

function takenNumbers(players: { bracketNumber: number | null }[], except?: number | null) {
  return players.map((player) => player.bracketNumber).filter((number): number is number => number != null && number !== except);
}

async function saveBracketNumber(
  tournamentId: string,
  size: number,
  players: { bracketNumber: number | null }[],
  bracketNumber: number | null,
  except?: number | null,
) {
  if (bracketNumber == null) return null;
  const message = checkBracketNumber(bracketNumber, size, takenNumbers(players, except), except);
  if (message) throw new Error(message);
  return bracketNumber;
}

export async function addPlayer(
  tournamentId: string,
  input: { name: string; nickname: string; phone: string; email: string; bracketNumber: number | null },
) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { players: true },
  });
  if (!tournament) throw new Error("No está el torneo.");
  if (tournament.status !== "draft") throw new Error("Las inscripciones ya cerraron.");
  if (tournament.players.length >= tournament.bracketSize) throw new Error("El cuadro ya está lleno.");
  const emailError = checkEmail(input.email);
  if (emailError) throw new Error(emailError);
  const bracketNumber = await saveBracketNumber(tournamentId, tournament.bracketSize, tournament.players, input.bracketNumber);
  const seed = tournament.players.reduce((max, player) => Math.max(max, player.seed), 0) + 1;
  try {
    await prisma.player.create({
      data: {
        tournamentId,
        name: input.name,
        nickname: input.nickname || null,
        phone: input.phone || null,
        email: input.email.trim() || null,
        seed: bracketNumber ?? seed,
        bracketNumber,
      },
    });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new Error(`El número ${input.bracketNumber} ya está ocupado.`);
    }
    throw error;
  }
}

export async function updatePlayer(
  tournamentId: string,
  playerId: string,
  input: { name: string; nickname: string; phone: string; email: string; bracketNumber?: number | null },
) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { players: true },
  });
  const player = tournament?.players.find((item) => item.id === playerId);
  if (!tournament || !player) throw new Error("No está el jugador.");
  const emailError = checkEmail(input.email);
  if (emailError) throw new Error(emailError);
  const data: { name: string; nickname: string | null; phone: string | null; email: string | null; bracketNumber?: number | null; seed?: number } = {
    name: input.name,
    nickname: input.nickname || null,
    phone: input.phone || null,
    email: input.email.trim() || null,
  };
  if (tournament.status === "draft" && input.bracketNumber !== undefined) {
    data.bracketNumber = await saveBracketNumber(
      tournamentId,
      tournament.bracketSize,
      tournament.players,
      input.bracketNumber,
      player.bracketNumber,
    );
    if (data.bracketNumber != null) data.seed = data.bracketNumber;
  }
  try {
    await prisma.player.update({ where: { id: playerId }, data });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") {
      throw new Error(`El número ${input.bracketNumber} ya está ocupado.`);
    }
    throw error;
  }
}

export async function removePlayer(tournamentId: string, playerId: string) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
  if (!tournament) throw new Error("No está el torneo.");
  if (tournament.status !== "draft") throw new Error("Ya no se puede quitar jugadores.");
  await prisma.player.delete({ where: { id: playerId } });
}

export async function startTournament(tournamentId: string) {
  const tournament = await prisma.tournament.findUnique({
    where: { id: tournamentId },
    include: { players: { orderBy: { bracketNumber: "asc" } } },
  });
  if (!tournament) throw new Error("No está el torneo.");
  if (tournament.status !== "draft") throw new Error("El torneo ya empezó.");
  if (tournament.players.length < 2) throw new Error("Inscribe al menos 2 jugadores.");
  if (tournament.format === "single_elimination") {
    if (tournament.bracketSize !== 8 && tournament.bracketSize !== 16 && tournament.bracketSize !== 32) {
      throw new Error("Tamaño de cuadro no válido.");
    }
  } else if (!isBracketSize(tournament.bracketSize) || tournament.bracketSize === 8) {
    throw new Error("Tamaño de cuadro no válido.");
  }
  if (tournament.players.length > tournament.bracketSize) throw new Error("Hay más jugadores que el cuadro.");
  const missing = playersMissingNumber(tournament.players);
  if (missing.length) throw new Error(`Falta el número en el bracket de: ${missing.join(", ")}.`);
  const lines: Array<string | null> = Array.from({ length: tournament.bracketSize }, () => null);
  for (const player of tournament.players) {
    const number = player.bracketNumber;
    if (number == null) continue;
    const message = checkBracketNumber(number, tournament.bracketSize, []);
    if (message) throw new Error(`${player.name}: ${message}`);
    if (lines[number - 1]) throw new Error(`El número ${number} ya está ocupado.`);
    lines[number - 1] = player.id;
  }
  if (tournament.format === "single_elimination") {
    const matches = buildSingleElimination(tournament.bracketSize);
    seatSingle(matches, tournament.bracketSize, tournament.players);
    await prisma.$transaction(async (tx) => {
      await tx.match.createMany({
        data: matches.map((match) => {
          const left = partsOf(match.slot0);
          const right = partsOf(match.slot1);
          const winner = partsOf(match.winnerId);
          const done = match.status === "done";
          return {
            tournamentId,
            matchKey: match.key,
            side: match.side,
            bracket: match.bracket,
            groupCode: match.groupCode,
            roundIndex: match.roundIndex,
            roundCode: match.columnLabel,
            matchIndex: match.matchIndex,
            label: match.label,
            columnLabel: match.columnLabel,
            scoreToken: newScoreToken(),
            slot0PlayerId: left.playerId,
            slot0Bye: left.bye,
            slot1PlayerId: right.playerId,
            slot1Bye: right.bye,
            score0: match.score0,
            score1: match.score1,
            winnerId: done ? winner.playerId : null,
            winnerBye: done ? winner.bye : false,
            auto: match.auto,
            status: done ? "done" : match.status,
          };
        }),
      });
      await tx.tournament.update({ where: { id: tournamentId }, data: { status: "active" } });
    });
    await assignAvailableTables(tournamentId);
    return;
  }
  if (tournament.format === "groups_knockout") {
    const matches = buildGroupsKnockout(tournament.bracketSize);
    seatGroups(matches, tournament.players);
    await prisma.$transaction(async (tx) => {
      await tx.match.createMany({
        data: matches.map((match) => {
          const left = partsOf(match.slot0);
          const right = partsOf(match.slot1);
          const winner = partsOf(match.winnerId);
          const done = match.status === "done";
          return {
            tournamentId,
            matchKey: match.key,
            side: match.side,
            bracket: match.bracket,
            groupCode: match.groupCode,
            roundIndex: match.roundIndex,
            roundCode: match.groupCode ?? match.columnLabel,
            matchIndex: match.matchIndex,
            label: match.label,
            columnLabel: match.columnLabel,
            scoreToken: newScoreToken(),
            slot0PlayerId: left.playerId,
            slot0Bye: left.bye,
            slot1PlayerId: right.playerId,
            slot1Bye: right.bye,
            score0: match.score0,
            score1: match.score1,
            winnerId: done ? winner.playerId : null,
            winnerBye: done ? winner.bye : false,
            auto: match.auto,
            status: done ? "done" : match.status,
          };
        }),
      });
      await tx.tournament.update({ where: { id: tournamentId }, data: { status: "active" } });
    });
    await assignAvailableTables(tournamentId);
    return;
  }
  const def = generateBracket(tournament.bracketSize);
  const state = createState(def, lines, tournament.resetFinal);
  await prisma.$transaction(async (tx) => {
    await tx.match.createMany({
      data: def.matches.map((node) => {
        const data = matchData(node.id, node, state.matches[node.id]);
        return { tournamentId, scoreToken: newScoreToken(), ...data };
      }),
    });
    await tx.tournament.update({ where: { id: tournamentId }, data: { status: "active" } });
  });
  await assignAvailableTables(tournamentId);
}

export async function saveResult(
  tournamentId: string,
  matchKey: string,
  winnerId: string,
  scores: [number, number],
  tableNumber: string | null,
) {
  const bundle = await loadBundle(tournamentId);
  if (!bundle) throw new Error("No está el torneo.");
  if (bundle.tournament.status === "draft") throw new Error("El torneo todavía no empieza.");
  if (bundle.tournament.format === "groups_knockout" || bundle.tournament.format === "single_elimination") {
    await saveGroupResult(bundle, matchKey, winnerId, scores, tableNumber);
    return;
  }
  const match = bundle.state.matches[matchKey];
  if (!match) throw new Error("No está el partido.");
  const players = match.players;
  if (!players[0] || !players[1] || players[0] === BYE || players[1] === BYE) {
    throw new Error("Ese partido no se captura a mano.");
  }
  assertScores(raceToForMatch(bundle.tournament, bundle.def.byId[matchKey]?.side ?? "winners"), scores, [players[0], players[1]], winnerId);
  const before = structuredClone(bundle.state);
  if (match.status === "complete") {
    if (match.winnerId === winnerId) {
      updateScores(bundle.state, matchKey, scores);
    } else {
      const check = canEditResult(bundle.def, bundle.state, matchKey, startedKeys(bundle.tournament.matches, matchKey));
      if (!check.ok) throw new Error(check.reason ?? "No se puede cambiar el ganador.");
      clearResult(bundle.def, bundle.state, matchKey, startedKeys(bundle.tournament.matches, matchKey));
      recordResult(bundle.def, bundle.state, matchKey, winnerId, scores);
    }
  } else {
    recordResult(bundle.def, bundle.state, matchKey, winnerId, scores);
  }
  await prisma.$transaction(async (tx) => {
    await persist(bundle, before, tx);
    if (tableNumber != null) {
      await tx.match.updateMany({
        where: { tournamentId, matchKey },
        data: { tableNumber: tableNumber || null },
      });
    }
  });
  await assignAvailableTables(tournamentId);
}

async function saveGroupResult(
  bundle: TournamentBundle,
  matchKey: string,
  winnerId: string,
  scores: [number, number],
  tableNumber: string | null,
) {
  const match = bundle.state.matches[matchKey];
  if (!match) throw new Error("No está el partido.");
  const players = match.players;
  if (!players[0] || !players[1] || players[0] === BYE || players[1] === BYE) {
    throw new Error("Ese partido no se captura a mano.");
  }
  assertScores(raceToForMatch(bundle.tournament, bundle.def.byId[matchKey]?.side ?? "group"), scores, [players[0], players[1]], winnerId);
  if (match.status === "complete" && match.winnerId === winnerId) {
    await prisma.match.updateMany({
      where: { tournamentId: bundle.tournament.id, matchKey },
      data: { score0: scores[0], score1: scores[1], ...(tableNumber != null ? { tableNumber: tableNumber || null } : {}) },
    });
    await prisma.tournament.update({ where: { id: bundle.tournament.id }, data: { revision: { increment: 1 } } });
    return;
  }
  const results = humanResults(bundle.tournament.matches, matchKey);
  results.push({ key: matchKey, winnerId, scores });
  const next =
    bundle.tournament.format === "single_elimination"
      ? replaySingle(bundle.tournament.bracketSize, bundle.tournament.players, results)
      : replayGroups(bundle.tournament.bracketSize, bundle.tournament.players, results);
  if (match.status === "complete") {
    const blocked = groupChangeBlocked(bundle.tournament.matches, next, matchKey);
    if (blocked) throw new Error(blocked);
  }
  await prisma.$transaction(async (tx) => {
    await persistGroups(bundle.tournament.id, bundle.tournament.matches, next, tx);
    if (tableNumber != null) {
      await tx.match.updateMany({
        where: { tournamentId: bundle.tournament.id, matchKey },
        data: { tableNumber: tableNumber || null },
      });
    }
  });
  await assignAvailableTables(bundle.tournament.id);
}

export async function correctability(tournamentId: string, matchKey: string): Promise<{ ok: boolean; reason?: string }> {
  const bundle = await loadBundle(tournamentId);
  if (!bundle) return { ok: false, reason: "No está el torneo." };
  if (bundle.tournament.format === "groups_knockout" || bundle.tournament.format === "single_elimination") {
    const row = bundle.tournament.matches.find((match) => match.matchKey === matchKey);
    if (!row || row.status !== "done" || row.auto) return { ok: true };
    const results = humanResults(bundle.tournament.matches, matchKey);
    try {
      const next =
        bundle.tournament.format === "single_elimination"
          ? replaySingle(bundle.tournament.bracketSize, bundle.tournament.players, results)
          : replayGroups(bundle.tournament.bracketSize, bundle.tournament.players, results);
      const blocked = groupChangeBlocked(bundle.tournament.matches, next, matchKey);
      return blocked ? { ok: false, reason: blocked } : { ok: true };
    } catch (error) {
      return { ok: false, reason: error instanceof Error ? error.message : "No se puede cambiar el ganador." };
    }
  }
  return canEditResult(bundle.def, bundle.state, matchKey, startedKeys(bundle.tournament.matches, matchKey));
}

export async function setTable(tournamentId: string, matchKey: string, tableNumber: string) {
  const next = tableNumber.trim() || null;
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey, auto: false } });
  if (!row) return;
  await prisma.match.update({
    where: { id: row.id },
    data: {
      tableNumber: next,
      tableAssignedAt: next && !row.tableAssignedAt ? new Date() : next ? row.tableAssignedAt : null,
    },
  });
}

export async function recallMatch(tournamentId: string, matchKey: string) {
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey } });
  if (!row || row.status !== "live" || !row.tableNumber) throw new Error("Ese partido no está en mesa.");
  await prisma.match.update({
    where: { id: row.id },
    data: { announceNonce: { increment: 1 }, recalledAt: new Date() },
  });
  await prisma.tournament.update({ where: { id: tournamentId }, data: { revision: { increment: 1 } } });
}

export async function returnMatchToQueue(tournamentId: string, matchKey: string) {
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey } });
  if (!row || row.status !== "live") throw new Error("Ese partido no está en mesa.");
  await prisma.match.update({
    where: { id: row.id },
    data: {
      status: "ready",
      tableNumber: null,
      tableAssignedAt: null,
      queuedAt: new Date(),
      score0: null,
      score1: null,
      timerRunning: false,
      timerStartedAt: null,
      timerAccumulatedMs: 0,
      assignedNotifiedAt: null,
      preAlertNotifiedAt: null,
    },
  });
  await prisma.tournament.update({ where: { id: tournamentId }, data: { revision: { increment: 1 } } });
  await assignAvailableTables(tournamentId);
}

export async function startTimer(tournamentId: string, matchKey: string) {
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey } });
  if (!row || row.auto || row.status === "done") throw new Error("Ese partido no se puede cronometrar.");
  if (!row.slot0PlayerId || !row.slot1PlayerId || row.slot0Bye || row.slot1Bye) {
    throw new Error("Todavía no están los dos jugadores.");
  }
  if (row.timerRunning) return;
  await prisma.match.update({
    where: { id: row.id },
    data: { timerRunning: true, timerStartedAt: new Date(), status: "live" },
  });
  await prisma.tournament.update({ where: { id: tournamentId }, data: { revision: { increment: 1 } } });
}

export async function pauseTimer(tournamentId: string, matchKey: string) {
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey } });
  if (!row?.timerRunning || !row.timerStartedAt) return;
  const extra = Date.now() - row.timerStartedAt.getTime();
  await prisma.match.update({
    where: { id: row.id },
    data: {
      timerRunning: false,
      timerStartedAt: null,
      timerAccumulatedMs: row.timerAccumulatedMs + Math.max(0, extra),
      status: "live",
    },
  });
  await prisma.tournament.update({ where: { id: tournamentId }, data: { revision: { increment: 1 } } });
}

export async function saveExpressRoster(tournamentId: string, names: string[]) {
  const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId }, include: { players: true } });
  if (!tournament) throw new Error("No está el torneo.");
  if (tournament.mode !== "express") throw new Error("Esta lista es solo para Express.");
  if (tournament.status !== "draft") throw new Error("El torneo ya empezó.");
  if (names.length !== tournament.bracketSize) throw new Error("La lista no coincide con el tamaño.");
  const rows = names
    .map((name, index) => ({ name: name.trim(), bracketNumber: index + 1 }))
    .filter((row) => row.name.length > 0);
  if (rows.some((row) => row.name.length < 2)) throw new Error("Cada nombre tiene que tener al menos 2 letras.");
  if (rows.length < 2) throw new Error("Inscribe al menos 2 jugadores.");
  await prisma.$transaction(async (tx) => {
    await tx.player.deleteMany({ where: { tournamentId } });
    await tx.player.createMany({
      data: rows.map((row) => ({
        tournamentId,
        name: row.name,
        seed: row.bracketNumber,
        bracketNumber: row.bracketNumber,
      })),
    });
  });
}

export async function undoLastExpressResult(tournamentId: string) {
  const bundle = await loadBundle(tournamentId);
  if (!bundle || bundle.tournament.mode !== "express") throw new Error("Solo se puede deshacer en Express.");
  const last = [...bundle.tournament.matches]
    .filter((match) => match.status === "done" && !match.auto && match.finishedAt)
    .sort((a, b) => (b.finishedAt?.getTime() ?? 0) - (a.finishedAt?.getTime() ?? 0))[0];
  if (!last?.winnerId || last.score0 == null || last.score1 == null) throw new Error("No hay un resultado para deshacer.");
  const check = await correctability(tournamentId, last.matchKey);
  if (!check.ok) throw new Error(check.reason ?? "El siguiente partido ya empezó.");
  if (bundle.tournament.format === "single_elimination") {
    const results = humanResults(bundle.tournament.matches, last.matchKey);
    const next = replaySingle(bundle.tournament.bracketSize, bundle.tournament.players, results);
    await prisma.$transaction(async (tx) => {
      await persistGroups(tournamentId, bundle.tournament.matches, next, tx);
    });
  } else {
    const checkEdit = canEditResult(bundle.def, bundle.state, last.matchKey, startedKeys(bundle.tournament.matches, last.matchKey));
    if (!checkEdit.ok) throw new Error(checkEdit.reason ?? "El siguiente partido ya empezó.");
    const before = structuredClone(bundle.state);
    clearResult(bundle.def, bundle.state, last.matchKey, startedKeys(bundle.tournament.matches, last.matchKey));
    await persist(bundle, before);
  }
  await assignAvailableTables(tournamentId);
}

export async function updatePurse(
  tournamentId: string,
  input: { bolsaGarantizada: number | null; entradas: number | null; bolsaAcumulada: number | null },
) {
  await prisma.tournament.update({ where: { id: tournamentId }, data: input });
}

export async function updatePrizes(tournamentId: string, amounts: Array<number | null>) {
  await prisma.$transaction(
    amounts.slice(0, 8).map((amount, index) =>
      prisma.prize.upsert({
        where: { tournamentId_position: { tournamentId, position: index + 1 } },
        update: { amount },
        create: { tournamentId, position: index + 1, amount },
      }),
    ),
  );
}

export function placementRows(bundle: TournamentBundle) {
  if (bundle.tournament.format === "single_elimination") {
    const matches = singleFromRows(bundle.tournament);
    return bundle.tournament.players.map((player) => {
      const lost = matches.find((match) => match.status === "done" && match.winnerId && match.winnerId !== player.id && (match.slot0 === player.id || match.slot1 === player.id));
      if (!lost) return { playerId: player.id, from: 0, to: 0, kind: "active" as const };
      const champion = matches.find((match) => match.key === "K-F")?.winnerId === player.id;
      if (champion) return { playerId: player.id, from: 1, to: 1, kind: "champion" as const };
      if (lost.key === "K-F") return { playerId: player.id, from: 2, to: 2, kind: "finalist" as const };
      return { playerId: player.id, from: 3, to: bundle.tournament.bracketSize, kind: "eliminated" as const };
    });
  }
  if (bundle.tournament.format === "groups_knockout") {
    return groupStandings(
      bundle.tournament.bracketSize,
      groupsFromRows(bundle.tournament),
      bundle.tournament.players.map((player) => player.id),
    );
  }
  return standings(
    bundle.def,
    bundle.state,
    bundle.tournament.players.map((player) => player.id),
  );
}
