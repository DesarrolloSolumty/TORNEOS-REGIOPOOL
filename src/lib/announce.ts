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

export function pickSpanishVoice<T extends VoiceChoice>(voices: T[]): T | null {
  const rank = (voice: T) => {
    const lang = voice.lang.toLowerCase().replace("_", "-");
    const name = voice.name.toLowerCase();
    const mexican = lang === "es-mx" || lang.startsWith("es-mx");
    if (mexican && name.includes("dalia")) return 0;
    if (mexican) return 1;
    if (lang === "es-419" || lang.startsWith("es-419")) return 2;
    if (lang === "es-us" || lang.startsWith("es-us")) return 3;
    if (lang === "es-es" || lang.startsWith("es-es")) return 4;
    if (lang === "es" || lang.startsWith("es-")) return 5;
    return 9;
  };
  return [...voices].sort((a, b) => rank(a) - rank(b)).find((voice) => rank(voice) < 9) ?? null;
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
