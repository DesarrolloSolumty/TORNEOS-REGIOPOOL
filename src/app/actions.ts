"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { adminGateEnabled, adminCookie, adminCookieValue, cookieMatches } from "@/lib/admin";
import { cookies } from "next/headers";
import { MODALITIES, parseMoney, type ModalityId } from "@/lib/catalog";
import { parseOptionalRace } from "@/lib/race";
import {
  addPlayer,
  createTournament,
  deleteTournament,
  pauseTimer,
  removePlayer,
  recallMatch,
  saveExpressRoster,
  undoLastExpressResult,
  returnMatchToQueue,
  saveResult,
  setBracketSize,
  setResetFinal,
  setTable,
  startTimer,
  startTournament,
  updatePlayer,
  updatePrizes,
  updatePurse,
  updateTournamentDetails,
} from "@/lib/tournament";

export type ActionState = { ok: true; message?: string } | { ok: false; message: string };

function refresh(tournamentId?: string) {
  revalidatePath("/");
  if (!tournamentId) return;
  revalidatePath(`/torneos/${tournamentId}`);
  revalidatePath(`/torneos/${tournamentId}/bracket`);
  revalidatePath(`/torneos/${tournamentId}/jugadores`);
}

function text(formData: FormData, key: string): string {
  const value = formData.get(key);
  return typeof value === "string" ? value.trim() : "";
}

function fail(error: unknown): ActionState {
  return { ok: false, message: error instanceof Error ? error.message : "No se pudo guardar." };
}

async function assertAdmin() {
  if (!adminGateEnabled()) return;
  const expected = await adminCookieValue();
  const jar = await cookies();
  if (!cookieMatches(jar.get(adminCookie)?.value, expected)) redirect("/acceso");
}

export async function createTournamentAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();

  const name = text(formData, "name");
  const date = text(formData, "date");
  const venue = text(formData, "venue");
  const modality = text(formData, "modality");
  const raceTo = Number(text(formData, "raceTo"));
  let losersRaceTo: number | null = null;
  let finalRaceTo: number | null = null;
  try {
    losersRaceTo = parseOptionalRace(text(formData, "losersRaceTo"), "La carrera de perdedores");
    finalRaceTo = parseOptionalRace(text(formData, "finalRaceTo"), "La carrera de la final");
  } catch (error) {
    return fail(error);
  }
  const bracketSize = Number(text(formData, "bracketSize"));
  const resetFinal = formData.get("resetFinal") === "on";
  const mode = text(formData, "mode") === "express" ? "express" : "full";
  const requestedFormat = text(formData, "format");
  const format =
    requestedFormat === "groups_knockout"
      ? "groups_knockout"
      : requestedFormat === "single_elimination"
        ? "single_elimination"
        : "double_elimination";
  let raceToKnockout: number | null = null;
  try {
    raceToKnockout = parseOptionalRace(text(formData, "raceToKnockout"), "La carrera de eliminación directa");
  } catch (error) {
    return fail(error);
  }
  const tableRaw = text(formData, "tableCount");
  const tableCount = tableRaw === "" ? null : Number(tableRaw);
  const autoAssignTables = formData.get("autoAssignTables") === "on";
  const emailNotificationsEnabled = formData.get("emailNotificationsEnabled") === "on";
  const preAlertGamesRemaining = Number(text(formData, "preAlertGamesRemaining") || "1");
  if (![0, 1, 2].includes(preAlertGamesRemaining)) return { ok: false, message: "El pre-aviso tiene que ser 0, 1 o 2 juegos." };
  if (mode === "express" && tableCount == null) return { ok: false, message: "Pon cuántas mesas hay." };
  if (tableCount != null && (!Number.isInteger(tableCount) || tableCount < 1 || tableCount > 32)) {
    return { ok: false, message: "Las mesas tienen que ser de 1 a 32." };
  }
  if (name.length < 2) return { ok: false, message: "Ponle nombre al torneo." };
  const expressDate = date || new Date().toISOString().slice(0, 10);
  if (mode !== "express" && !/^\d{4}-\d{2}-\d{2}$/.test(date)) return { ok: false, message: "Elige la fecha." };
  if (mode !== "express" && !MODALITIES.some((item) => item.id === modality)) return { ok: false, message: "Elige la modalidad." };
  if (!Number.isInteger(raceTo) || raceTo < 1 || raceTo > 99) return { ok: false, message: "La carrera tiene que ser de 1 a 99." };
  let tournament: { id: string };
  try {
    tournament = await createTournament({
      name,
      date: mode === "express" ? expressDate : date,
      venue,
      modality: (mode === "express" ? "bola8" : modality) as ModalityId,
      mode,
      raceTo,
      losersRaceTo,
      finalRaceTo,
      tableCount,
      autoAssignTables: mode === "express" ? true : autoAssignTables,
      emailNotificationsEnabled: mode === "express" ? false : emailNotificationsEnabled,
      preAlertGamesRemaining,
      bracketSize,
      resetFinal,
      format,
      raceToGroups: format === "groups_knockout" ? raceTo : null,
      raceToKnockout,
    });
  } catch (error) {
    return fail(error);
  }
  refresh();
  redirect(`/torneos/${tournament.id}/jugadores`);
}

export async function saveExpressRosterAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const tournamentId = text(formData, "tournamentId");
  const size = Number(text(formData, "size"));
  const names = Array.from({ length: size }, (_, index) => text(formData, `name${index + 1}`));
  try {
    await saveExpressRoster(tournamentId, names);
    refresh(tournamentId);
    return { ok: true, message: "Lista guardada." };
  } catch (error) {
    return fail(error);
  }
}

export async function undoExpressAction(formData: FormData) {
  await assertAdmin();
  const tournamentId = text(formData, "tournamentId");
  try {
    await undoLastExpressResult(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "No se pudo deshacer.")}`);
  }
  refresh(tournamentId);
}

export async function addPlayerAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  const name = text(formData, "name");
  if (name.length < 2) return { ok: false, message: "Escribe el nombre del jugador." };
  try {
    const rawNumber = text(formData, "bracketNumber");
    const bracketNumber = rawNumber === "" ? null : Number(rawNumber);
    await addPlayer(tournamentId, {
      name,
      nickname: text(formData, "nickname"),
      phone: text(formData, "phone"),
      email: text(formData, "email"),
      bracketNumber,
    });
    refresh(tournamentId);
    return { ok: true };
  } catch (error) {
    return fail(error);
  }
}

export async function updatePlayerAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    const rawNumber = text(formData, "bracketNumber");
    await updatePlayer(tournamentId, text(formData, "playerId"), {
      name: text(formData, "name"),
      nickname: text(formData, "nickname"),
      phone: text(formData, "phone"),
      email: text(formData, "email"),
      bracketNumber: rawNumber === "" ? null : Number(rawNumber),
    });
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}/jugadores?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
}

export async function removePlayerAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  await removePlayer(tournamentId, text(formData, "playerId"));
  refresh(tournamentId);
}

export async function startTournamentAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    await startTournament(tournamentId);
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}/jugadores?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
  redirect(`/torneos/${tournamentId}`);
}

export async function setBracketSizeAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    await setBracketSize(tournamentId, Number(text(formData, "bracketSize")));
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}/jugadores?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
}

export async function setResetAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    await setResetFinal(tournamentId, formData.get("resetFinal") === "on");
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
}

export async function saveResultAction(input: {
  tournamentId: string;
  matchKey: string;
  winnerId: string;
  score0: number;
  score1: number;
  tableNumber: string;
}): Promise<ActionState> {
  await assertAdmin();

  try {
    await saveResult(input.tournamentId, input.matchKey, input.winnerId, [input.score0, input.score1], input.tableNumber);
    refresh(input.tournamentId);
    revalidatePath(`/torneos/${input.tournamentId}/partidos/${input.matchKey}`);
    return { ok: true, message: "Resultado guardado." };
  } catch (error) {
    return fail(error);
  }
}

export async function setTableAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  await setTable(tournamentId, text(formData, "matchKey"), text(formData, "tableNumber"));
  refresh(tournamentId);
  revalidatePath(`/torneos/${tournamentId}/partidos/${text(formData, "matchKey")}`);
}

export async function recallMatchAction(formData: FormData) {
  await assertAdmin();
  const tournamentId = text(formData, "tournamentId");
  const matchKey = text(formData, "matchKey");
  try {
    await recallMatch(tournamentId, matchKey);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
  refresh(tournamentId);
  revalidatePath(`/torneos/${tournamentId}/partidos/${matchKey}`);
  revalidatePath(`/torneos/${tournamentId}/pantalla`);
}

export async function returnMatchAction(formData: FormData) {
  await assertAdmin();
  const tournamentId = text(formData, "tournamentId");
  const matchKey = text(formData, "matchKey");
  try {
    await returnMatchToQueue(tournamentId, matchKey);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
  refresh(tournamentId);
  revalidatePath(`/torneos/${tournamentId}/partidos/${matchKey}`);
  revalidatePath(`/torneos/${tournamentId}/pantalla`);
}

export async function startTimerAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  const matchKey = text(formData, "matchKey");
  try {
    await startTimer(tournamentId, matchKey);
  } catch (error) {
    redirect(`/torneos/${tournamentId}/partidos/${matchKey}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
  refresh(tournamentId);
  revalidatePath(`/torneos/${tournamentId}/partidos/${matchKey}`);
}

export async function pauseTimerAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  const matchKey = text(formData, "matchKey");
  await pauseTimer(tournamentId, matchKey);
  refresh(tournamentId);
  revalidatePath(`/torneos/${tournamentId}/partidos/${matchKey}`);
}

export async function updatePurseAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    await updatePurse(tournamentId, {
      bolsaGarantizada: parseMoney(formData.get("bolsaGarantizada")),
      entradas: parseMoney(formData.get("entradas")),
      bolsaAcumulada: parseMoney(formData.get("bolsaAcumulada")),
    });
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
}

export async function updatePrizesAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  try {
    const amounts = Array.from({ length: 8 }, (_, index) => parseMoney(formData.get(`prize${index + 1}`)));
    await updatePrizes(tournamentId, amounts);
    refresh(tournamentId);
  } catch (error) {
    redirect(`/torneos/${tournamentId}?error=${encodeURIComponent(error instanceof Error ? error.message : "Error")}`);
  }
}

export async function updateDetailsAction(formData: FormData) {
  await assertAdmin();

  const tournamentId = text(formData, "tournamentId");
  const name = text(formData, "name");
  const raceTo = Number(text(formData, "raceTo"));
  const requested = text(formData, "returnTo");
  const back = requested.startsWith(`/torneos/${tournamentId}`) ? requested : `/torneos/${tournamentId}/jugadores`;
  if (name.length < 2) {
    redirect(`${back}?error=${encodeURIComponent("Ponle nombre al torneo.")}`);
  }
  if (!Number.isInteger(raceTo) || raceTo < 1 || raceTo > 99) {
    redirect(`${back}?error=${encodeURIComponent("La carrera tiene que ser de 1 a 99.")}`);
  }
  let losersRaceTo: number | null = null;
  let finalRaceTo: number | null = null;
  try {
    losersRaceTo = parseOptionalRace(text(formData, "losersRaceTo"), "La carrera de perdedores");
    finalRaceTo = parseOptionalRace(text(formData, "finalRaceTo"), "La carrera de la final");
  } catch (error) {
    redirect(`${back}?error=${encodeURIComponent(error instanceof Error ? error.message : "Carrera no válida.")}`);
  }
  await updateTournamentDetails(tournamentId, {
    name,
    date: text(formData, "date"),
    venue: text(formData, "venue"),
    modality: text(formData, "modality"),
    raceTo,
    losersRaceTo,
    finalRaceTo,
    raceToGroups: formData.has("raceToKnockout") ? raceTo : null,
    raceToKnockout: (() => {
      try {
        return parseOptionalRace(text(formData, "raceToKnockout"), "La carrera de eliminación directa");
      } catch {
        return null;
      }
    })(),
    tableCount: (() => {
      const raw = text(formData, "tableCount");
      if (!raw) return null;
      const value = Number(raw);
      if (!Number.isInteger(value) || value < 1 || value > 32) {
        redirect(`${back}?error=${encodeURIComponent("Las mesas tienen que ser de 1 a 32.")}`);
      }
      return value;
    })(),
    autoAssignTables: formData.get("autoAssignTables") === "on",
    emailNotificationsEnabled: formData.get("emailNotificationsEnabled") === "on",
    noShowToleranceMin: (() => {
      const value = Number(text(formData, "noShowToleranceMin") || "5");
      if (!Number.isInteger(value) || value < 1 || value > 30) {
        redirect(`${back}?error=${encodeURIComponent("La tolerancia tiene que ser de 1 a 30 minutos.")}`);
      }
      return value;
    })(),
    preAlertGamesRemaining: (() => {
      const value = Number(text(formData, "preAlertGamesRemaining") || "1");
      if (![0, 1, 2].includes(value)) {
        redirect(`${back}?error=${encodeURIComponent("El pre-aviso tiene que ser 0, 1 o 2 juegos.")}`);
      }
      return value;
    })(),
  });
  refresh(tournamentId);
}

export async function sendTestEmailAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  await assertAdmin();
  const to = text(formData, "to");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(to)) return { ok: false, message: "Escribe un correo válido." };
  const { sendMail } = await import("@/lib/email");
  const result = await sendMail({
    to,
    subject: "Prueba de Regio Pool Torneos",
    text: "Este es un correo de prueba de Regio Pool Torneos. Si lo recibiste, el envío quedó bien.",
    html: "<p>Este es un correo de prueba de <strong>Regio Pool Torneos</strong>. Si lo recibiste, el envío quedó bien.</p>",
  });
  if (!result.ok) return { ok: false, message: result.error };
  return { ok: true, message: `Correo de prueba enviado a ${to}.` };
}

export async function deleteTournamentAction(formData: FormData) {
  await assertAdmin();
  const tournamentId = text(formData, "tournamentId");
  await deleteTournament(tournamentId);
  refresh();
  redirect("/");
}
