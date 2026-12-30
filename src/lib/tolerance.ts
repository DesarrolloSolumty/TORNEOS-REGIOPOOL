export function playHasStarted(score0: number | null, score1: number | null) {
  return (score0 ?? 0) > 0 || (score1 ?? 0) > 0;
}

export function toleranceRemainingMs(tableAssignedAt: string | null, minutes: number, now = Date.now()) {
  if (!tableAssignedAt) return null;
  const end = new Date(tableAssignedAt).getTime() + minutes * 60_000;
  return Math.max(0, end - now);
}
