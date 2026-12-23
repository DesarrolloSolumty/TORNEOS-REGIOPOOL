"use client";

import { useState } from "react";
import { deleteTournamentAction } from "@/app/actions";

export function DeleteTournamentButton({ id, name }: { id: string; name: string }) {
  const [confirm, setConfirm] = useState(false);

  if (!confirm) {
    return (
      <button type="button" onClick={() => setConfirm(true)} className="mt-4 self-start text-sm font-semibold text-danger">
        Borrar
      </button>
    );
  }

  return (
    <div className="mt-4 flex flex-wrap items-center gap-2">
      <p className="text-sm">¿Borrar {name}?</p>
      <form action={deleteTournamentAction}>
        <input type="hidden" name="tournamentId" value={id} />
        <button type="submit" className="rounded-full bg-danger px-3 py-1.5 text-sm font-semibold text-white">
          Sí, borrar
        </button>
      </form>
      <button type="button" onClick={() => setConfirm(false)} className="rounded-full border border-line px-3 py-1.5 text-sm font-semibold">
        Cancelar
      </button>
    </div>
  );
}
