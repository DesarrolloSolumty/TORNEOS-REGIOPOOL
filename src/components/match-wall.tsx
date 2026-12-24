import Link from "next/link";
import { DoneChip, MatchCard } from "@/components/match-cards";
import { TvWall } from "@/components/tv-wall";
import type { MatchCardView, StandingView } from "@/lib/view";

function placeGroups(rows: StandingView[]) {
  const placed = rows.filter((row) => row.kind !== "active");
  const groups: { label: string; names: string[] }[] = [];
  for (const row of placed) {
    const last = groups[groups.length - 1];
    if (last && last.label === row.label) last.names.push(row.name);
    else groups.push({ label: row.label, names: [row.name] });
  }
  return groups;
}

export function MatchWall({
  live,
  ready,
  done,
  byes,
  standings,
  quiet = false,
  fill = false,
  datosHref,
  onRepeat,
}: {
  live: MatchCardView[];
  ready: MatchCardView[];
  done: MatchCardView[];
  byes: number;
  standings: StandingView[];
  quiet?: boolean;
  fill?: boolean;
  datosHref?: string;
  onRepeat?: (match: MatchCardView) => void;
}) {
  const groups = placeGroups(standings);
  const active = standings.filter((row) => row.kind === "active").length;
  if (fill) return <TvWall live={live} ready={ready} done={done} byes={byes} standings={standings} onRepeat={onRepeat} />;

  return (
    <div className={fill ? "flex h-full min-h-0 flex-col gap-3" : "space-y-4"}>
      <div className={fill ? "grid min-h-0 flex-1 gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]" : "grid gap-4 xl:grid-cols-[minmax(0,1fr)_22rem]"}>
        <section className="flex min-h-0 min-w-0 flex-col">
          <h2 className="font-display text-2xl font-semibold xl:text-3xl">En curso</h2>
          {live.length === 0 ? (
            <p className="mt-3 text-lg text-muted">Nadie en mesa.</p>
          ) : (
            <div className={fill ? "live-grid fill mt-3 min-h-0 flex-1" : "live-grid mt-3"}>
              {live.map((match) => (
                <MatchCard key={match.matchKey} match={match} large quiet={quiet} />
              ))}
            </div>
          )}
        </section>
        <section className={fill ? "min-h-0 overflow-auto" : ""}>
          <h2 className="font-display text-2xl font-semibold">Listos</h2>
          {ready.length === 0 ? (
            <p className="mt-3 text-muted">Todavía no hay partidos con los dos nombres.</p>
          ) : (
            <div className="mt-3 grid gap-3">
              {ready.map((match) => (
                <MatchCard key={match.matchKey} match={match} quiet={quiet} />
              ))}
            </div>
          )}
        </section>
      </div>

      <section className={fill ? "max-h-[34vh] shrink-0 overflow-auto" : ""}>
        <div className="flex items-baseline justify-between gap-3">
          <h2 className="font-display text-2xl font-semibold">Jugados</h2>
          <p className="text-sm text-muted">{byes} pases</p>
        </div>
        {done.length === 0 ? (
          <p className="mt-2 text-muted">Aún no hay resultados.</p>
        ) : (
          <div className="mt-2 grid gap-2 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 2xl:grid-cols-6">
            {done.map((match) => (
              <DoneChip key={match.matchKey} match={match} />
            ))}
          </div>
        )}
      </section>

      {groups.length > 0 || active > 0 ? (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {groups.map((group) => (
            <p key={group.label} className="shrink-0 rounded-2xl border border-line bg-card px-3 py-2 text-sm">
              <span className="font-display font-semibold text-felt">{group.label}</span>{" "}
              <span>{group.names.join(", ")}</span>
            </p>
          ))}
          {active > 0 ? (
            <p className="shrink-0 rounded-2xl border border-line bg-card px-3 py-2 text-sm text-muted">{active} siguen en el cuadro</p>
          ) : null}
        </div>
      ) : null}
      {quiet || !datosHref ? null : (
        <p className="text-sm text-muted">
          Bolsa y premios están en{" "}
          <Link href={datosHref} className="font-semibold text-felt">
            Datos
          </Link>
          .
        </p>
      )}
    </div>
  );
}
