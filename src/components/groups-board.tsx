import Link from "next/link";
import { BracketBoard } from "@/components/bracket-board";
import type { MatchCardView, RoundView } from "@/lib/view";

function MiniMatch({ match }: { match: MatchCardView }) {
  const done = match.status === "done" || match.status === "bye";
  return (
    <Link href={match.href} className="block rounded-2xl border border-line bg-card px-3 py-2 hover:border-felt">
      <p className="text-[11px] font-semibold uppercase tracking-wide text-muted">{match.label}</p>
      {match.players.map((player, index) => (
        <p key={index} className={`flex justify-between gap-2 text-sm ${player.winner ? "font-semibold text-felt" : ""}`}>
          <span className="truncate">{player.name}</span>
          <span className="tabular">{player.score ?? ""}</span>
        </p>
      ))}
      <p className="mt-1 text-[11px] text-muted">
        {match.status === "live" ? `En mesa ${match.tableNumber ?? ""}`.trim() : done ? "Jugado" : match.status === "ready" ? "Listo" : "En espera"}
      </p>
    </Link>
  );
}

export function GroupsBoard({
  groups,
  knockout,
  zoom = 0.7,
}: {
  groups: { code: string; matches: MatchCardView[]; first: string | null; second: string | null }[];
  knockout: RoundView[];
  zoom?: number;
}) {
  return (
    <div className="space-y-6">
      <section className="grid gap-4 md:grid-cols-2 xl:grid-cols-4">
        {groups.map((group) => (
          <article key={group.code} className="rounded-3xl border border-line bg-card/70 p-3">
            <header className="mb-2 flex items-end justify-between gap-2">
              <h2 className="font-display text-2xl font-semibold">Grupo {group.code}</h2>
              <p className="text-right text-xs text-muted">
                {group.first ? `1° ${group.first}` : "1° por definir"}
                <br />
                {group.second ? `2° ${group.second}` : "2° por definir"}
              </p>
            </header>
            <div className="grid gap-2">
              {group.matches.map((match) => (
                <MiniMatch key={match.matchKey} match={match} />
              ))}
            </div>
          </article>
        ))}
      </section>
      <section>
        <h2 className="mb-3 font-display text-3xl font-semibold">Eliminación directa</h2>
        <BracketBoard rounds={knockout} initialZoom={zoom} />
      </section>
    </div>
  );
}
