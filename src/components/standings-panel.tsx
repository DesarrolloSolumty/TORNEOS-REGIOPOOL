import { updatePrizesAction, updatePurseAction } from "@/app/actions";
import { formatMxn, formatPlace, ordinalEs } from "@/lib/bracket/format";
import type { PrizeRowView, StandingView } from "@/lib/view";

const inputClass = "w-full rounded-xl border border-line bg-card px-3 py-2 text-ink outline-none focus:ring-2 focus:ring-felt/30";

export function StandingsList({ rows }: { rows: StandingView[] }) {
  const placed = rows.filter((row) => row.kind !== "active");
  const active = rows.filter((row) => row.kind === "active");
  const groups: { label: string; names: string[] }[] = [];
  for (const row of placed) {
    const last = groups[groups.length - 1];
    if (last && last.label === row.label) last.names.push(row.name);
    else groups.push({ label: row.label, names: [row.name] });
  }
  return (
    <div>
      <h2 className="font-display text-xl font-semibold">Posiciones</h2>
      {groups.length === 0 ? <p className="mt-2 text-sm text-muted">Todavía no hay eliminados.</p> : null}
      <ol className="mt-3 space-y-2">
        {groups.map((group) => (
          <li key={group.label} className="rounded-2xl border border-line bg-card px-3 py-2">
            <p className="font-display text-sm font-semibold text-felt">{group.label}</p>
            <p className="text-sm">{group.names.join(", ")}</p>
          </li>
        ))}
      </ol>
      {active.length > 0 ? (
        <div className="mt-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-muted">Siguen en el cuadro</p>
          <p className="mt-1 text-sm">{active.map((row) => row.name).join(", ")}</p>
        </div>
      ) : null}
    </div>
  );
}

export function ResultsTable({ tournamentId, rows }: { tournamentId: string; rows: PrizeRowView[] }) {
  return (
    <form action={updatePrizesAction} className="rounded-3xl border border-line bg-card p-4">
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <h2 className="font-display text-xl font-semibold">Resultados</h2>
      <div className="mt-3 overflow-x-auto">
        <table className="w-full min-w-[280px] text-left text-sm">
          <thead>
            <tr className="border-b border-line text-xs uppercase tracking-wide text-muted">
              <th className="py-2 pr-3 font-semibold">Lugar</th>
              <th className="py-2 pr-3 font-semibold">Jugador</th>
              <th className="py-2 font-semibold">Premio</th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => (
              <tr key={row.position} className="border-b border-line/70">
                <td className="py-2 pr-3 font-display font-semibold">{ordinalEs(row.position)}</td>
                <td className="py-2 pr-3">
                  {row.players.length === 0 ? <span className="text-muted">—</span> : row.players.map((player) => player.name).join(", ")}
                  {row.players[0] && row.position >= 5 ? (
                    <span className="mt-0.5 block text-[11px] text-muted">{formatPlace(row.position <= 6 ? 5 : 7, row.position <= 6 ? 6 : 8)}</span>
                  ) : null}
                </td>
                <td className="py-2">
                  <input
                    className={inputClass}
                    name={`prize${row.position}`}
                    inputMode="numeric"
                    defaultValue={row.amount ?? ""}
                    placeholder={formatMxn(null)}
                    aria-label={`Premio del lugar ${row.position}`}
                  />
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <button type="submit" className="mt-3 rounded-full bg-felt px-4 py-2 text-sm font-semibold text-white hover:bg-felt-dark">
        Guardar premios
      </button>
    </form>
  );
}

export function PurseForm({
  tournamentId,
  bolsaGarantizada,
  entradas,
  bolsaAcumulada,
  players,
}: {
  tournamentId: string;
  bolsaGarantizada: number | null;
  entradas: number | null;
  bolsaAcumulada: number | null;
  players: number;
}) {
  return (
    <form action={updatePurseAction} className="rounded-3xl border border-line bg-card p-4">
      <input type="hidden" name="tournamentId" value={tournamentId} />
      <h2 className="font-display text-xl font-semibold">Bolsa</h2>
      <p className="mt-1 text-sm text-muted">{players} inscritos. Montos en pesos mexicanos, opcionales.</p>
      <div className="mt-3 grid gap-3 sm:grid-cols-3">
        <label className="text-sm font-semibold">
          Bolsa garantizada
          <input className={`${inputClass} mt-1 font-normal`} name="bolsaGarantizada" inputMode="numeric" defaultValue={bolsaGarantizada ?? ""} />
        </label>
        <label className="text-sm font-semibold">
          Entradas
          <input className={`${inputClass} mt-1 font-normal`} name="entradas" inputMode="numeric" defaultValue={entradas ?? ""} />
        </label>
        <label className="text-sm font-semibold">
          Bolsa acumulada
          <input className={`${inputClass} mt-1 font-normal`} name="bolsaAcumulada" inputMode="numeric" defaultValue={bolsaAcumulada ?? ""} />
        </label>
      </div>
      <button type="submit" className="mt-3 rounded-full border border-line px-4 py-2 text-sm font-semibold hover:bg-surface">
        Guardar bolsa
      </button>
    </form>
  );
}
