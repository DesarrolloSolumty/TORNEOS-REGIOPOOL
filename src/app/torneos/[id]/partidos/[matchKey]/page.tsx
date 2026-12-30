import Link from "next/link";
import { notFound } from "next/navigation";
import { ShareMatch } from "@/components/share-match";
import { raceToForMatch } from "@/lib/race";
import { pauseTimerAction, setTableAction, startTimerAction } from "@/app/actions";
import { LiveClock } from "@/components/live-clock";
import { ScorePad } from "@/components/score-pad";
import { TableActions } from "@/components/table-actions";
import { ToleranceClock } from "@/components/tolerance-clock";
import { formatClock, displayName } from "@/lib/bracket/format";
import { BYE } from "@/lib/bracket/types";
import { scorerUrl } from "@/lib/lan";
import { elapsedMs, correctability, loadBundle } from "@/lib/tournament";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string; matchKey: string }> }) {
  const { matchKey } = await params;
  return { title: `Partido ${matchKey}` };
}

export default async function MatchPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string; matchKey: string }>;
  searchParams: Promise<{ error?: string }>;
}) {
  const { id, matchKey } = await params;
  const query = await searchParams;
  const bundle = await loadBundle(id);
  if (!bundle) notFound();
  const node = bundle.def.byId[matchKey];
  const row = bundle.tournament.matches.find((match) => match.matchKey === matchKey);
  const runtime = bundle.state.matches[matchKey];
  if (!node || !row || !runtime) notFound();

  const names = new Map(bundle.tournament.players.map((player) => [player.id, player]));
  const labelOf = (ref: string | null) => {
    if (ref === BYE) return "Pase";
    if (!ref) return "Por definir";
    const player = names.get(ref);
    return player ? displayName(player) : "Jugador";
  };
  const fullOf = (ref: string | null) => {
    if (!ref || ref === BYE) return null;
    const player = names.get(ref);
    if (!player) return null;
    return player.nickname ? player.name : null;
  };
  const playable = runtime.players[0] && runtime.players[1] && runtime.players[0] !== BYE && runtime.players[1] !== BYE;
  const check = runtime.status === "complete" ? await correctability(id, matchKey) : { ok: true as const };
  const clock = row.status === "live" ? elapsedMs(row) : row.durationMs;
  const raceTo = raceToForMatch(bundle.tournament, node.side);
  const contacts = [row.slot0PlayerId, row.slot1PlayerId].map((playerId) => {
    const player = bundle.tournament.players.find((item) => item.id === playerId);
    return { name: player ? displayName(player) : "Jugador", phone: player?.phone ?? null, email: player?.email ?? null };
  });

  return (
    <main className="mx-auto max-w-6xl space-y-6">
      <p className="text-sm text-muted">{node.columnLabel}</p>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="font-display text-4xl font-semibold">{node.label}</h1>
        <Link href={`/torneos/${id}`} className="text-sm font-semibold text-felt">
          Volver al tablero
        </Link>
      </div>
      {query.error ? <p className="rounded-2xl bg-danger-soft px-4 py-3 text-sm text-danger">{query.error}</p> : null}
      {bundle.tournament.mode !== "express" && row.scoreToken && !row.auto && (row.status === "live" || row.status === "ready") ? (
        <section className="rounded-3xl border border-line bg-card p-4">
          <p className="font-display text-2xl font-semibold">Enviar el marcador</p>
          <ShareMatch
            url={scorerUrl(row.scoreToken)}
            tournamentName={bundle.tournament.name}
            label={node.label}
            tableNumber={row.tableNumber}
            contacts={contacts}
          />
        </section>
      ) : null}

      <section className="rounded-3xl border border-line bg-card p-5">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-muted">Tiempo</p>
            {row.status === "live" ? (
              <LiveClock elapsedMs={elapsedMs(row)} running={row.timerRunning} className="text-5xl text-ink sm:text-6xl" />
            ) : (
              <p className="font-display text-5xl tabular sm:text-6xl">{clock != null && row.status === "done" ? formatClock(clock) : "00:00"}</p>
            )}
            <p className="mt-1 text-sm text-muted">
              {row.timerRunning ? "Corriendo" : row.status === "live" ? "En pausa" : row.status === "done" ? "Terminado" : "Sin empezar"}
              {row.tableNumber ? ` · Mesa ${row.tableNumber}` : ""}
            </p>
            <ToleranceClock
              live={row.status === "live"}
              tableAssignedAt={row.tableAssignedAt?.toISOString() ?? null}
              minutes={bundle.tournament.noShowToleranceMin}
              score0={row.score0}
              score1={row.score1}
            />
            {row.status === "live" ? <TableActions tournamentId={id} matchKey={matchKey} /> : null}
          </div>
          {playable && row.status !== "done" ? (
            <div className="flex flex-wrap gap-2">
              {row.timerRunning ? (
                <form action={pauseTimerAction}>
                  <input type="hidden" name="tournamentId" value={id} />
                  <input type="hidden" name="matchKey" value={matchKey} />
                  <button type="submit" className="rounded-full border border-line px-4 py-2 font-semibold">
                    Pausar
                  </button>
                </form>
              ) : (
                <form action={startTimerAction}>
                  <input type="hidden" name="tournamentId" value={id} />
                  <input type="hidden" name="matchKey" value={matchKey} />
                  <button type="submit" className="rounded-full bg-felt px-4 py-2 font-semibold text-white">
                    {row.timerAccumulatedMs > 0 ? "Reanudar" : "Iniciar"}
                  </button>
                </form>
              )}
            </div>
          ) : null}
        </div>
        {playable ? (
          <form action={setTableAction} className="mt-4 flex flex-wrap items-end gap-2">
            <input type="hidden" name="tournamentId" value={id} />
            <input type="hidden" name="matchKey" value={matchKey} />
            <label className="text-sm font-semibold">
              Mesa
              <input className="mt-1 block rounded-xl border border-line bg-card px-3 py-2 font-normal" name="tableNumber" defaultValue={row.tableNumber ?? ""} />
            </label>
            <button type="submit" className="rounded-full border border-line px-3 py-2 text-sm font-semibold">
              Asignar mesa
            </button>
          </form>
        ) : null}
      </section>

      <section className="grid gap-3 sm:grid-cols-2">
        {runtime.players.map((ref, index) => (
          <div key={index} className="rounded-3xl border border-line bg-card p-4">
            <p className="text-xs uppercase tracking-wide text-muted">{index === 0 ? "Arriba" : "Abajo"}</p>
            <p className="font-display text-3xl font-semibold">{labelOf(ref)}</p>
            {fullOf(ref) ? <p className="text-sm text-muted">{fullOf(ref)}</p> : null}
            {runtime.status === "complete" && runtime.winnerId === ref ? <p className="mt-2 text-sm font-semibold text-felt">Ganador</p> : null}
          </div>
        ))}
      </section>

      {row.auto ? <p className="text-muted">Este partido fue un pase automático. No se captura a mano.</p> : null}
      {!row.auto && !playable ? <p className="text-muted">Falta que se defina un jugador. El partido aparece en el tablero cuando los dos estén listos.</p> : null}
      {playable && !row.auto ? (
        <ScorePad
          tournamentId={id}
          matchKey={matchKey}
          raceTo={raceTo}
          players={[
            { id: runtime.players[0] as string, name: labelOf(runtime.players[0]) },
            { id: runtime.players[1] as string, name: labelOf(runtime.players[1]) },
          ]}
          initialScores={[row.score0 ?? 0, row.score1 ?? 0]}
          initialWinner={row.winnerId}
          tableNumber={row.tableNumber ?? ""}
          canChangeWinner={runtime.status !== "complete" || check.ok}
          lockReason={check.ok ? undefined : check.reason}
          done={runtime.status === "complete"}
        />
      ) : null}
      <p className="text-sm text-muted">Carrera a {raceTo}. El reloj se cuenta en el servidor: si recargas, sigue desde la misma hora.</p>
    </main>
  );
}
