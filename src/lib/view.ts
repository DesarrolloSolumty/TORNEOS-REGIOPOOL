export interface PersonView {
  id?: string | null;
  name: string;
  score: number | null;
  winner: boolean;
  bye: boolean;
  pending: boolean;
}

export interface TimerView {
  elapsedMs: number;
  running: boolean;
}

export type CardStatus = "pending" | "ready" | "live" | "done" | "bye";

export interface MatchCardView {
  id: string;
  matchKey: string;
  href: string;
  label: string;
  columnLabel: string;
  dropLabel: string | null;
  status: CardStatus;
  tableNumber: string | null;
  players: [PersonView, PersonView];
  timer: TimerView | null;
  durationMs: number | null;
  side: string;
  roundIndex: number;
  matchIndex: number;
  scorerUrl: string | null;
  qrDataUrl: string | null;
  tournamentName: string;
  contacts: { name: string; phone: string | null; email: string | null }[];
  assignedNotified: boolean;
  preAlertNotified: boolean;
  tableAssignedAt: string | null;
  announceNonce: number;
  noShowToleranceMin: number;
  score0: number | null;
  score1: number | null;
}

export interface RoundView {
  title: string;
  subtitle: string | null;
  matches: MatchCardView[];
}

export interface StandingView {
  playerId: string;
  name: string;
  seed: number;
  from: number;
  to: number;
  kind: "champion" | "finalist" | "eliminated" | "active";
  label: string;
}

export interface PrizeRowView {
  position: number;
  amount: number | null;
  players: { name: string; label: string }[];
}
