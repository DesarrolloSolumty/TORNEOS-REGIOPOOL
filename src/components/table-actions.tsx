"use client";

import { recallMatchAction, returnMatchAction } from "@/app/actions";

export function TableActions({ tournamentId, matchKey }: { tournamentId: string; matchKey: string }) {
  return (
    <div className="mt-2 flex flex-wrap gap-2">
      <form action={recallMatchAction}>
        <input type="hidden" name="tournamentId" value={tournamentId} />
        <input type="hidden" name="matchKey" value={matchKey} />
        <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold">
          Volver a cantar
        </button>
      </form>
      <form
        action={returnMatchAction}
        onSubmit={(event) => {
          if (!window.confirm("¿Devolver este partido a la fila? Se libera la mesa y nadie pierde.")) event.preventDefault();
        }}
      >
        <input type="hidden" name="tournamentId" value={tournamentId} />
        <input type="hidden" name="matchKey" value={matchKey} />
        <button type="submit" className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold text-danger">
          Devolver a la fila
        </button>
      </form>
    </div>
  );
}
