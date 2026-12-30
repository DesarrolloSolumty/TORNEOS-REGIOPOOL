export function MatchLegend() {
  return (
    <ul className="flex flex-wrap gap-2 text-xs font-semibold text-muted">
      <li className="rounded-full border border-felt px-2.5 py-1 text-felt">En mesa</li>
      <li className="rounded-full border border-gold/70 px-2.5 py-1 text-gold">En fila</li>
      <li className="rounded-full border border-line bg-card px-2.5 py-1">Terminada</li>
      <li className="rounded-full border border-dashed border-line px-2.5 py-1">En espera</li>
    </ul>
  );
}
