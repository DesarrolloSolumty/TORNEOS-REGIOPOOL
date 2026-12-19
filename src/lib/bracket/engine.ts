import { crossedDropOrder, generateBracket } from "./generate";
import { BYE, type BracketDefinition, type BracketSize, type BracketState, type RuntimeMatch } from "./types";

export interface EditCheck {
  ok: boolean;
  reason?: string;
}

function freshMatch(): RuntimeMatch {
  return {
    players: [null, null],
    scores: [null, null],
    winnerId: null,
    auto: false,
    status: "pending",
  };
}

export function refreshMatch(match: RuntimeMatch) {
  if (match.winnerId) {
    match.status = "complete";
    return;
  }
  match.status = match.players[0] && match.players[1] ? "ready" : "pending";
}

function otherPlayer(match: RuntimeMatch, winnerId: string): string | null {
  if (match.players[0] === winnerId) return match.players[1];
  if (match.players[1] === winnerId) return match.players[0];
  return null;
}

function place(state: BracketState, matchId: string, slot: 0 | 1, playerId: string) {
  const match = state.matches[matchId];
  if (!match) throw new Error(`Partido inexistente ${matchId}`);
  if (match.players[slot] === playerId) return;
  if (match.players[slot]) throw new Error(`El lugar del partido ${matchId} ya está ocupado`);
  match.players[slot] = playerId;
  refreshMatch(match);
}

function propagate(def: BracketDefinition, state: BracketState, matchId: string) {
  const node = def.byId[matchId];
  const match = state.matches[matchId];
  if (!node || !match?.winnerId) return;
  const loser = otherPlayer(match, match.winnerId);
  if (node.winnerTo) place(state, node.winnerTo.matchId, node.winnerTo.slot, match.winnerId);
  if (node.loserTo && loser) place(state, node.loserTo.matchId, node.loserTo.slot, loser);
}

function finishFinals(def: BracketDefinition, state: BracketState, matchId: string) {
  if (matchId === def.grandFinalId) {
    const match = state.matches[matchId];
    if (!match?.winnerId) return;
    const losersSideWon = match.winnerId === match.players[1] && match.winnerId !== BYE;
    if (state.resetFinal && losersSideWon) {
      const reset = state.matches[def.resetFinalId];
      reset.players = [match.players[0], match.players[1]];
      reset.winnerId = null;
      reset.scores = [null, null];
      reset.auto = false;
      refreshMatch(reset);
      state.resetTriggered = true;
      state.championId = null;
      return;
    }
    state.resetTriggered = false;
    state.championId = match.winnerId === BYE ? null : match.winnerId;
    return;
  }
  if (matchId === def.resetFinalId) {
    const winner = state.matches[matchId]?.winnerId;
    state.championId = winner && winner !== BYE ? winner : null;
  }
}

export function resolveByes(def: BracketDefinition, state: BracketState) {
  for (let guard = 0; guard < def.matches.length * 4; guard += 1) {
    let changed = false;
    for (const node of def.matches) {
      if (node.id === def.resetFinalId && !state.resetTriggered) continue;
      const match = state.matches[node.id];
      if (!match || match.status === "complete") continue;
      const [a, b] = match.players;
      if (!a || !b) continue;
      if (a !== BYE && b !== BYE) continue;
      const winner = a === BYE && b === BYE ? BYE : a === BYE ? b : a;
      match.winnerId = winner;
      match.scores = [null, null];
      match.auto = true;
      match.status = "complete";
      propagate(def, state, node.id);
      finishFinals(def, state, node.id);
      changed = true;
    }
    if (!changed) return;
  }
  throw new Error("Los pases automáticos no terminaron de resolverse");
}

export function createState(
  def: BracketDefinition,
  playerIdsByLine: Array<string | null | undefined>,
  resetFinal: boolean,
): BracketState {
  const humans = playerIdsByLine.filter((id): id is string => Boolean(id));
  if (humans.length < 2) throw new Error("Hacen falta al menos 2 jugadores");
  if (playerIdsByLine.length > def.size) throw new Error("Hay más jugadores que lugares en el cuadro");
  const state: BracketState = {
    matches: {},
    resetFinal,
    resetTriggered: false,
    championId: null,
  };
  for (const node of def.matches) state.matches[node.id] = freshMatch();

  // Línea 1 arriba, línea N abajo. Un hueco es Pase.
  const slots = Array.from({ length: def.size }, (_, index) => playerIdsByLine[index] || BYE);

  for (const id of def.winnersRounds[0]?.matchIds ?? []) {
    const node = def.byId[id];
    const left = node.sources[0].position ?? 0;
    const right = node.sources[1].position ?? 1;
    const match = state.matches[id];
    match.players = [slots[left] ?? BYE, slots[right] ?? BYE];
    refreshMatch(match);
  }

  resolveByes(def, state);
  return state;
}

export function blankState(def: BracketDefinition, resetFinal: boolean): BracketState {
  const state: BracketState = {
    matches: {},
    resetFinal,
    resetTriggered: false,
    championId: null,
  };
  for (const node of def.matches) state.matches[node.id] = freshMatch();
  return state;
}

function downstreamBlocks(
  def: BracketDefinition,
  state: BracketState,
  matchId: string,
  externallyStarted: ReadonlySet<string>,
): string | null {
  const node = def.byId[matchId];
  const targets: string[] = [];
  if (node.winnerTo) targets.push(node.winnerTo.matchId);
  if (node.loserTo) targets.push(node.loserTo.matchId);
  if (matchId === def.grandFinalId && state.resetTriggered) targets.push(def.resetFinalId);

  for (const targetId of targets) {
    const dest = state.matches[targetId];
    if (!dest) continue;
    if (dest.status !== "complete" && externallyStarted.has(targetId)) {
      return "Ya empezó un partido que depende de este resultado";
    }
    if (dest.status === "complete" && !dest.auto) {
      return "Ya hay un resultado capturado más adelante. Corrígelo primero.";
    }
    if (dest.status === "complete" && dest.auto) {
      const nested = downstreamBlocks(def, state, targetId, externallyStarted);
      if (nested) return nested;
    }
  }
  return null;
}

export function canEditResult(
  def: BracketDefinition,
  state: BracketState,
  matchId: string,
  externallyStarted: ReadonlySet<string> = new Set(),
): EditCheck {
  const match = state.matches[matchId];
  if (!match || match.status !== "complete") return { ok: false, reason: "Ese partido no tiene resultado." };
  if (match.auto) return { ok: false, reason: "Es un pase automático. Se corrige al cambiar el partido que lo provocó." };
  const block = downstreamBlocks(def, state, matchId, externallyStarted);
  if (block) return { ok: false, reason: block };
  return { ok: true };
}

function undoFeed(def: BracketDefinition, state: BracketState, matchId: string, slot: 0 | 1, playerId: string) {
  const dest = state.matches[matchId];
  if (!dest || dest.players[slot] !== playerId) return;
  if (dest.status === "complete") {
    if (!dest.auto) throw new Error("No se puede deshacer: hay un resultado siguiente capturado.");
    undoMatch(def, state, matchId, true);
  }
  if (dest.players[slot] === playerId) dest.players[slot] = null;
  if (dest.status !== "complete") refreshMatch(dest);
}

function undoMatch(def: BracketDefinition, state: BracketState, matchId: string, internal: boolean) {
  const node = def.byId[matchId];
  const match = state.matches[matchId];
  if (!match || match.status !== "complete" || !match.winnerId) return;
  if (internal && !match.auto) throw new Error("No se puede deshacer un resultado siguiente ya capturado.");

  if (matchId === def.grandFinalId && state.resetTriggered) {
    const reset = state.matches[def.resetFinalId];
    if (reset.status === "complete" && !reset.auto) {
      throw new Error("La revancha ya tiene resultado.");
    }
    reset.players = [null, null];
    reset.winnerId = null;
    reset.scores = [null, null];
    reset.auto = false;
    refreshMatch(reset);
    state.resetTriggered = false;
  }

  const winner = match.winnerId;
  const loser = otherPlayer(match, winner);
  if (node.winnerTo) undoFeed(def, state, node.winnerTo.matchId, node.winnerTo.slot, winner);
  if (node.loserTo && loser) undoFeed(def, state, node.loserTo.matchId, node.loserTo.slot, loser);

  match.winnerId = null;
  match.scores = [null, null];
  match.auto = false;
  refreshMatch(match);
  if (matchId === def.grandFinalId || matchId === def.resetFinalId) state.championId = null;
}

export function clearResult(
  def: BracketDefinition,
  state: BracketState,
  matchId: string,
  externallyStarted: ReadonlySet<string> = new Set(),
) {
  const check = canEditResult(def, state, matchId, externallyStarted);
  if (!check.ok) throw new Error(check.reason ?? "No se puede corregir ese resultado");
  undoMatch(def, state, matchId, false);
}

export function recordResult(
  def: BracketDefinition,
  state: BracketState,
  matchId: string,
  winnerId: string,
  scores: [number | null, number | null] = [null, null],
) {
  const match = state.matches[matchId];
  if (!match) throw new Error("Partido inexistente");
  if (match.status === "complete") throw new Error("Ese partido ya tiene resultado. Corrígelo primero.");
  if (match.status !== "ready") throw new Error("Todavía no están los dos jugadores.");
  if (winnerId === BYE) throw new Error("Un pase no se captura a mano.");
  if (match.players[0] !== winnerId && match.players[1] !== winnerId) {
    throw new Error("El ganador no juega ese partido.");
  }
  if (match.players[0] === BYE || match.players[1] === BYE) {
    throw new Error("Ese partido es un pase automático.");
  }
  match.winnerId = winnerId;
  match.scores = scores;
  match.auto = false;
  match.status = "complete";
  propagate(def, state, matchId);
  finishFinals(def, state, matchId);
  resolveByes(def, state);
}

export function updateScores(
  state: BracketState,
  matchId: string,
  scores: [number | null, number | null],
) {
  const match = state.matches[matchId];
  if (!match || match.status !== "complete" || match.auto) {
    throw new Error("Solo se puede ajustar el marcador de un partido ya capturado.");
  }
  match.scores = scores;
}

export function readyMatchIds(def: BracketDefinition, state: BracketState): string[] {
  return def.matches
    .filter((node) => {
      if (node.id === def.resetFinalId && !state.resetTriggered) return false;
      return state.matches[node.id]?.status === "ready";
    })
    .map((node) => node.id);
}

export function createSeededBracket(size: BracketSize, playerIdsByLine: Array<string | null | undefined>, resetFinal = false) {
  const def = generateBracket(size);
  const state = createState(def, playerIdsByLine, resetFinal);
  return { def, state };
}

export { crossedDropOrder, generateBracket };
