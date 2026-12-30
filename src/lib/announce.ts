export type AnnouncePlayer = {
  name: string;
  pending?: boolean;
  bye?: boolean;
};

export type AnnounceMatch = {
  matchKey: string;
  status: string;
  side: string;
  roundIndex: number;
  columnLabel: string;
  tableNumber: string | null;
  players: AnnouncePlayer[];
};

export type LiveAnnouncementMap = Record<string, string | null>;

function tableOf(match: AnnounceMatch): string | null {
  const table = match.tableNumber?.trim() ?? "";
  return table ? table : null;
}

function bothPlayersReady(match: AnnounceMatch): boolean {
  if (match.players.length < 2) return false;
  return match.players.every((player) => player.name.trim() && !player.pending && !player.bye);
}

export function isAnnounceable(match: AnnounceMatch): boolean {
  return match.status === "live" && bothPlayersReady(match);
}

export function snapshotLiveMatches(matches: AnnounceMatch[]): LiveAnnouncementMap {
  const snapshot: LiveAnnouncementMap = {};
  for (const match of matches) {
    if (!isAnnounceable(match)) continue;
    snapshot[match.matchKey] = tableOf(match);
  }
  return snapshot;
}

function knockoutPhrase(columnLabel: string): string {
  const label = columnLabel.trim();
  if (label === "Cuartos" || label === "Cuartos de final") return "Cuartos de final";
  if (label === "Semifinales" || label === "Semifinal") return "Semifinal";
  if (label === "Final") return "Final";
  if (label === "Octavos" || label === "Octavos de final") return "Octavos de final";
  if (label === "Dieciseisavos" || label === "Dieciseisavos de final") return "Dieciseisavos de final";
  return label || "Eliminación directa";
}

export function roundPhrase(match: Pick<AnnounceMatch, "side" | "roundIndex" | "columnLabel">): string {
  if (match.side === "winners") return `Ronda ${match.roundIndex + 1} de ganadores`;
  if (match.side === "losers") return `Ronda ${match.roundIndex + 1} de perdedores`;
  if (match.side === "grand") return "Gran final";
  if (match.side === "reset") return "Revancha de la gran final";
  if (match.side === "group") {
    const label = match.columnLabel.trim();
    return label.startsWith("Grupo ") ? label : `Grupo ${label || "?"}`;
  }
  if (match.side === "knockout" || match.side === "final") return knockoutPhrase(match.columnLabel);
  return match.columnLabel.trim() || "Siguiente ronda";
}

export function buildMatchAnnouncement(match: AnnounceMatch): string {
  const left = match.players[0]?.name.trim() || "Jugador";
  const right = match.players[1]?.name.trim() || "Jugador";
  const table = tableOf(match);
  const mesa = table ? `, Mesa ${table}` : "";
  return `Siguiente partida, ${roundPhrase(match)}: ${left} contra ${right}${mesa}.`;
}

export type VoiceChoice = {
  name: string;
  lang: string;
};

const FEMALE_VOICES = ["dalia", "sabina", "paulina", "paloma", "sofia", "elena", "helena", "laura", "monica", "maria", "isabela", "camila", "carmen", "lupe"];
const MALE_VOICES = ["raul", "jorge", "pablo", "diego", "alvaro", "carlos", "miguel", "juan"];

function localeTier(lang: string): number {
  const normalized = lang.toLowerCase().replace("_", "-");
  if (normalized === "es-mx" || normalized.startsWith("es-mx")) return 0;
  if (normalized === "es-419" || normalized.startsWith("es-419")) return 1;
  if (normalized === "es-us" || normalized.startsWith("es-us")) return 2;
  if (normalized === "es-es" || normalized.startsWith("es-es")) return 3;
  if (normalized === "es" || normalized.startsWith("es-")) return 4;
  return 9;
}

function voiceGenderRank(name: string): number {
  const normalized = name.toLowerCase();
  if (normalized.includes("dalia")) return 0;
  if (FEMALE_VOICES.some((voice) => normalized.includes(voice))) return 1;
  if (MALE_VOICES.some((voice) => normalized.includes(voice))) return 3;
  return 2;
}

export function pickSpanishVoice<T extends VoiceChoice>(voices: T[]): T | null {
  const rank = (voice: T) => {
    const tier = localeTier(voice.lang);
    if (tier >= 9) return 90;
    return tier * 10 + voiceGenderRank(voice.name);
  };
  return [...voices].sort((a, b) => rank(a) - rank(b)).find((voice) => rank(voice) < 90) ?? null;
}

export function announcementClaimKey(matchKey: string, tableNumber: string | null, nonce = 0): string {
  return `${matchKey}::${tableNumber?.trim() || ""}::${nonce}`;
}

export function detectRecallAnnouncements<T extends { matchKey: string; announceNonce?: number; status: string; players: AnnouncePlayer[] }>(
  previousNonces: Record<string, number> | null,
  currentMatches: T[],
): T[] {
  if (previousNonces == null) return [];
  return currentMatches.filter((match) => {
    if (match.status !== "live") return false;
    if (!match.players.every((player) => player.name.trim() && !player.pending && !player.bye)) return false;
    const previous = previousNonces[match.matchKey] ?? 0;
    return (match.announceNonce ?? 0) > previous;
  });
}

export function snapshotAnnounceNonces(
  matches: { matchKey: string; announceNonce?: number }[],
): Record<string, number> {
  return Object.fromEntries(matches.map((match) => [match.matchKey, match.announceNonce ?? 0]));
}

export function textAlreadyQueued(text: string, speaking: string | null, queued: string[]): boolean {
  return speaking === text || queued.includes(text);
}

export function claimVoiceSlot(
  storage: Pick<Storage, "getItem" | "setItem">,
  claimKey: string,
  now: number,
  ttlMs = 20_000,
): boolean {
  const storageKey = `rpt-voz-claim:${claimKey}`;
  const previous = Number(storage.getItem(storageKey) ?? "");
  if (Number.isFinite(previous) && previous > 0 && now - previous < ttlMs) return false;
  storage.setItem(storageKey, String(now));
  const written = Number(storage.getItem(storageKey) ?? "");
  return written === now;
}

export function detectNewAnnouncements(
  previousLiveMap: LiveAnnouncementMap | null,
  currentMatches: AnnounceMatch[],
): AnnounceMatch[] {
  if (previousLiveMap == null) return [];
  const fresh: AnnounceMatch[] = [];
  for (const match of currentMatches) {
    if (!isAnnounceable(match)) continue;
    const table = tableOf(match);
    if (!(match.matchKey in previousLiveMap) || previousLiveMap[match.matchKey] !== table) fresh.push(match);
  }
  return fresh;
}
