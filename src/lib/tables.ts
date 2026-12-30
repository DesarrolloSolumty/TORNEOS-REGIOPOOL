export type QueueMatch = {
  id: string;
  auto: boolean;
  status: string;
  slot0PlayerId: string | null;
  slot1PlayerId: string | null;
  slot0Bye: boolean;
  slot1Bye: boolean;
  tableNumber: string | null;
  side: string;
  roundIndex: number;
  matchIndex: number;
  queuedAt?: Date | string | null;
};

const SIDE_ORDER: Record<string, number> = { group: 0, winners: 0, losers: 1, knockout: 1, grand: 2, final: 2, reset: 3 };

export function isQueued(match: QueueMatch): boolean {
  if (match.auto || match.status === "live" || match.status === "done") return false;
  return Boolean(match.slot0PlayerId && match.slot1PlayerId && !match.slot0Bye && !match.slot1Bye);
}

export function queueOrder(matches: QueueMatch[]): QueueMatch[] {
  return matches.filter(isQueued).sort((a, b) => {
    const aReturned = a.queuedAt ? 1 : 0;
    const bReturned = b.queuedAt ? 1 : 0;
    if (aReturned !== bReturned) return aReturned - bReturned;
    if (a.queuedAt && b.queuedAt) {
      const delta = new Date(a.queuedAt).getTime() - new Date(b.queuedAt).getTime();
      if (delta !== 0) return delta;
    }
    if (a.roundIndex !== b.roundIndex) return a.roundIndex - b.roundIndex;
    const side = (SIDE_ORDER[a.side] ?? 9) - (SIDE_ORDER[b.side] ?? 9);
    if (side !== 0) return side;
    return a.matchIndex - b.matchIndex;
  });
}

export function freeTables(tableCount: number, matches: QueueMatch[]): string[] {
  const busy = new Set(
    matches.filter((match) => match.status === "live" && match.tableNumber).map((match) => match.tableNumber),
  );
  const free: string[] = [];
  for (let table = 1; table <= tableCount; table += 1) {
    const label = String(table);
    if (!busy.has(label)) free.push(label);
  }
  return free;
}

export function planTableAssignments(
  tableCount: number | null | undefined,
  autoAssignTables: boolean,
  matches: QueueMatch[],
): { matchId: string; tableNumber: string }[] {
  if (!autoAssignTables || !tableCount || tableCount < 1) return [];
  const free = freeTables(tableCount, matches);
  const queue = queueOrder(matches);
  const plan: { matchId: string; tableNumber: string }[] = [];
  for (let index = 0; index < free.length && index < queue.length; index += 1) {
    const match = queue[index];
    const tableNumber = free[index];
    if (!match || !tableNumber) break;
    plan.push({ matchId: match.id, tableNumber });
  }
  return plan;
}

export function checkEmail(value: string): string | null {
  const email = value.trim();
  if (!email) return null;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return "El correo no se ve bien.";
  return null;
}

export function whatsappDigits(phone: string): string | null {
  const digits = phone.replace(/\D/g, "");
  if (digits.length === 10) return `52${digits}`;
  if (digits.length >= 11 && digits.length <= 15) return digits;
  return null;
}
