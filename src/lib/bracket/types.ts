export const BYE = "BYE";

export type BracketSize = 8 | 16 | 32 | 64;

export type Side = "winners" | "losers" | "grand" | "reset" | "group" | "knockout" | "final";

export type MatchStatus = "pending" | "ready" | "complete";

export interface Feed {
  matchId: string;
  slot: 0 | 1;
}

export interface SlotSource {
  kind: "seed" | "winner" | "loser";
  /** Posición 0..size-1 en la primera ronda (solo kind seed). */
  position?: number;
  matchId?: string;
}

export interface PlaceBand {
  from: number;
  to: number;
}

export interface MatchNode {
  id: string;
  side: Side;
  roundIndex: number;
  roundCode: string;
  /** 0-based dentro de la ronda. */
  index: number;
  label: string;
  columnLabel: string;
  sources: [SlotSource, SlotSource];
  winnerTo: Feed | null;
  loserTo: Feed | null;
  /** Banda de lugar del perdedor, si esa derrota lo elimina. */
  eliminatesToPlace: PlaceBand | null;
  /** Texto del que cae de ganadores, p. ej. "Perdedor B2". */
  dropLabel: string | null;
  slotLabels?: [string, string];
}

export interface RoundMeta {
  side: "winners" | "losers";
  roundIndex: number;
  title: string;
  subtitle: string | null;
  matchIds: string[];
}

export interface BracketDefinition {
  size: BracketSize;
  matches: MatchNode[];
  byId: Record<string, MatchNode>;
  winnersRounds: RoundMeta[];
  losersRounds: RoundMeta[];
  grandFinalId: string;
  resetFinalId: string;
  losersFinalId: string;
  winnersFinalId: string;
}

export interface RuntimeMatch {
  players: [string | null, string | null];
  scores: [number | null, number | null];
  winnerId: string | null;
  auto: boolean;
  status: MatchStatus;
}

export interface BracketState {
  matches: Record<string, RuntimeMatch>;
  resetFinal: boolean;
  resetTriggered: boolean;
  championId: string | null;
}

export interface StandingRow {
  playerId: string;
  from: number;
  to: number;
  kind: "champion" | "finalist" | "eliminated" | "active";
}

export function isBracketSize(value: number): value is BracketSize {
  return value === 8 || value === 16 || value === 32 || value === 64;
}
