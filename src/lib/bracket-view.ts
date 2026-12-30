export function chunkGroups<T>(groups: T[], size = 4): T[][] {
  const pages: T[][] = [];
  for (let index = 0; index < groups.length; index += size) pages.push(groups.slice(index, index + size));
  return pages.length ? pages : [[]];
}

export function groupMatchOpen(status: string): boolean {
  return status !== "done" && status !== "bye";
}

export function defaultGroupsTab(
  groups: { matches: { status: string }[] }[],
  knockout: { matches: { status: string }[] }[],
): "grupos" | "llave" {
  const groupsOpen = groups.some((group) => group.matches.some((match) => groupMatchOpen(match.status)));
  const knockoutLive = knockout.some((round) => round.matches.some((match) => match.status === "live"));
  if (!groupsOpen || knockoutLive) return "llave";
  return "grupos";
}

export function bracketRowHeight(matchHeight: number, gap: number): number {
  return matchHeight + gap;
}

export function slotsOverlap(count: number, matchHeight: number, gap: number): boolean {
  if (count < 2) return false;
  const row = bracketRowHeight(matchHeight, gap);
  return matchHeight > row - gap;
}
