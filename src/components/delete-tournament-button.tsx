"use client";

import { useState } from "react";
import { deleteTournamentAction } from "@/app/actions";

export function DeleteTournamentButton({ tournamentId, name }: { tournamentId: string; name: string }) {
  const [confirming, setConfirming] = useState(false);

  if (!confirming) {
    return (
      <button
        type="button"
        onClick={() => setConfirming(true)}
        className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted hover:border-red-500 hover:text-red-600"
      >
        Borrar
      </button>
    );
  }

  return (
    <div className="flex items-center gap-2">
      <form action={deleteTournamentAction}>
        <input type="hidden" name="tournamentId" value={tournamentId} />
        <button
          type="submit"
          aria-label={`Confirmar borrado de ${name}`}
          className="rounded-full bg-red-600 px-3 py-1 text-xs font-semibold text-white hover:bg-red-700"
        >
          Sí, borrar
        </button>
      </form>
      <button
        type="button"
        onClick={() => setConfirming(false)}
        className="rounded-full border border-line px-3 py-1 text-xs font-semibold text-muted hover:text-ink"
      >
        Cancelar
      </button>
    </div>
  );
}
