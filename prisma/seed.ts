import { prisma } from "../src/lib/db";
import { saveResult, startTournament } from "../src/lib/tournament";

const banda = [
  ["Miguel Hernández", "El Chato", "81 1000 1001"],
  ["Ramón Salinas", "La Rana", ""],
  ["Jesús García", "El Diablo", "81 1000 1003"],
  ["Luis Morales", "El Flaco", ""],
  ["Carlos Treviño", "El Gallo", ""],
  ["Andrés Peña", "La Changa", "81 1000 1006"],
  ["Fernando Ruiz", "El Buitre", ""],
  ["Héctor Lozano", "El Matador", ""],
  ["Diego Ibarra", "El Coyote", ""],
  ["Pablo Núñez", "La Sombra", ""],
  ["Ricardo Solís", "El Tigre", "81 1000 1011"],
  ["Arturo Campos", "El Pistolero", ""],
  ["Sergio Blanco", "El Güero", ""],
  ["Mario Castillo", "El Negro", ""],
  ["Iván Perales", "El Chamaco", ""],
  ["Raúl Domínguez", "La Bala", "81 1000 1016"],
] as const;

const extras = [
  ["Óscar Mendoza", "El Vikingo", ""],
  ["Tomás Herrera", "El Jefe", ""],
  ["Enrique Paz", "El Potro", ""],
  ["Julián Cruz", "El Rayo", ""],
] as const;

const relampago = [
  ["Alfredo Vega", "El León", ""],
  ["Benito Ríos", "La Liebre", ""],
  ["César Navarrete", "El Tucán", ""],
  ["Daniel Olivares", "El Chino", ""],
  ["Emilio Pardo", "La Guagua", ""],
  ["Fabián Cano", "El Reloj", ""],
  ["Gonzalo Méndez", "El Tren", ""],
  ["Hugo Salcedo", "La Flecha", ""],
  ["Ismael Durán", "El Cuervo", ""],
  ["Joaquín Beltrán", "El Pollo", ""],
  ["Kevin Aranda", "El Zurdo", ""],
  ["Lorenzo Gil", "El Tanque", ""],
  ["Manuel Ortiz", "La Chispa", ""],
  ["Noé Villarreal", "El Sapo", ""],
  ["Omar Cárdenas", "El Bronco", ""],
  ["Pedro Alanís", "El Cometa", ""],
] as const;

async function enroll(
  tournamentId: string,
  people: ReadonlyArray<readonly [string, string, string]>,
  numbers?: number[],
) {
  for (const [index, person] of people.entries()) {
    const bracketNumber = numbers?.[index] ?? index + 1;
    await prisma.player.create({
      data: {
        tournamentId,
        name: person[0],
        nickname: person[1],
        phone: person[2] || null,
        seed: bracketNumber,
        bracketNumber,
      },
    });
  }
}

async function play(tournamentId: string, matchKey: string, slot: 0 | 1, scores: [number, number]) {
  const row = await prisma.match.findFirst({ where: { tournamentId, matchKey } });
  if (!row) throw new Error(`No está el partido ${matchKey}`);
  const winnerId = slot === 0 ? row.slot0PlayerId : row.slot1PlayerId;
  if (!winnerId) throw new Error(`${matchKey} no tiene jugador en el lugar ${slot + 1}`);
  const ordered: [number, number] = slot === 0 ? scores : [scores[1], scores[0]];
  await saveResult(tournamentId, matchKey, winnerId, ordered, null);
}

async function playOut(tournamentId: string) {
  for (let guard = 0; guard < 200; guard += 1) {
    const tournament = await prisma.tournament.findUnique({ where: { id: tournamentId } });
    if (tournament?.championId) return;
    const ready = await prisma.match.findMany({
      where: { tournamentId, status: "ready", auto: false },
      orderBy: [{ side: "asc" }, { roundIndex: "asc" }, { matchIndex: "asc" }],
    });
    const next = ready[0];
    if (!next?.slot0PlayerId || !next.slot1PlayerId) return;
    const pair = await prisma.player.findMany({ where: { id: { in: [next.slot0PlayerId, next.slot1PlayerId] } } });
    const left = pair.find((player) => player.id === next.slot0PlayerId);
    const right = pair.find((player) => player.id === next.slot1PlayerId);
    if (!left || !right) return;
    const winner = left.seed <= right.seed ? left : right;
    const loserScore = (left.seed + right.seed + next.matchIndex) % 5;
    await saveResult(tournamentId, next.matchKey, winner.id, winner.id === left.id ? [7, loserScore] : [loserScore, 7], null);
  }
  throw new Error("El torneo de muestra no terminó");
}

async function stampDurations(tournamentId: string) {
  const done = await prisma.match.findMany({
    where: { tournamentId, status: "done", auto: false },
    orderBy: { finishedAt: "asc" },
  });
  let clock = Date.now() - done.length * 18 * 60 * 1000;
  for (const [index, row] of done.entries()) {
    const minutes = 11 + ((index * 5) % 26);
    await prisma.match.update({
      where: { id: row.id },
      data: {
        durationMs: minutes * 60 * 1000,
        timerAccumulatedMs: minutes * 60 * 1000,
        timerRunning: false,
        finishedAt: new Date(clock),
      },
    });
    clock += 18 * 60 * 1000;
  }
}

async function main() {
  await prisma.tournament.deleteMany();

  const casa = await prisma.tournament.create({
    data: {
      name: "Copa Buena Bola",
      date: "2026-12-14",
      venue: "Billar El Triángulo, Monterrey",
      modality: "bola8",
      raceTo: 5,
      bracketSize: 16,
      resetFinal: false,
      bolsaGarantizada: 2000,
      entradas: 3200,
      bolsaAcumulada: 5200,
      prizes: { create: [2500, 1500, 800, 400, 0, 0, 0, 0].map((amount, index) => ({ position: index + 1, amount: amount || null })) },
    },
  });
  await enroll(casa.id, banda);
  await prisma.tournament.update({ where: { id: casa.id }, data: { tableCount: 4, autoAssignTables: true } });
  await startTournament(casa.id);
  const aScores: [number, number][] = [
    [5, 3],
    [5, 4],
    [5, 1],
    [5, 2],
    [5, 0],
    [5, 4],
    [5, 3],
    [5, 2],
  ];
  for (let index = 1; index <= 8; index += 1) {
    const upset = index === 2 || index === 6 || index === 8;
    await play(casa.id, `W-A-${index}`, upset ? 1 : 0, aScores[index - 1] ?? [5, 3]);
  }
  for (let index = 1; index <= 4; index += 1) await play(casa.id, `L-1-${index}`, 0, [5, 2]);
  await play(casa.id, "W-B-1", 0, [5, 4]);
  await play(casa.id, "W-B-2", 1, [5, 3]);
  await play(casa.id, "L-2-1", 0, [5, 1]);
  await play(casa.id, "L-2-2", 0, [5, 4]);
  await stampDurations(casa.id);
  const pendingLive = await prisma.match.findMany({
    where: { tournamentId: casa.id, matchKey: { in: ["W-B-3", "W-B-4"] } },
  });
  for (const row of pendingLive) {
    if (row.status !== "ready" && row.status !== "live") throw new Error(`${row.matchKey} quedó en ${row.status}, no listo para el reloj`);
  }
  await prisma.match.updateMany({
    where: { tournamentId: casa.id, matchKey: "W-B-3" },
    data: {
      status: "live",
      tableNumber: "1",
      score0: 3,
      score1: 2,
      timerRunning: true,
      timerStartedAt: new Date(Date.now() - 6 * 60 * 1000),
      timerAccumulatedMs: 0,
    },
  });
  await prisma.match.updateMany({
    where: { tournamentId: casa.id, matchKey: "W-B-4" },
    data: {
      status: "live",
      tableNumber: "3",
      score0: 4,
      score1: 3,
      timerRunning: true,
      timerStartedAt: new Date(Date.now() - 68 * 60 * 1000),
      timerAccumulatedMs: 0,
    },
  });

  const viernes = await prisma.tournament.create({
    data: {
      name: "Relámpago del viernes",
      date: "2026-12-06",
      venue: "Salón Los Compadres, San Nicolás",
      modality: "bola9",
      raceTo: 7,
      bracketSize: 16,
      resetFinal: false,
      bolsaGarantizada: 3000,
      entradas: 4800,
      bolsaAcumulada: 7800,
      prizes: {
        create: [4000, 2000, 1000, 500, 200, 200, null, null].map((amount, index) => ({
          position: index + 1,
          amount,
        })),
      },
    },
  });
  await enroll(viernes.id, relampago);
  await startTournament(viernes.id);
  await playOut(viernes.id);
  await stampDurations(viernes.id);

  const norte = await prisma.tournament.create({
    data: {
      name: "Copa Norte",
      date: "2026-12-13",
      venue: "Club Regio, Guadalupe",
      modality: "bola8",
      raceTo: 5,
      bracketSize: 32,
      resetFinal: false,
      bolsaGarantizada: 1500,
      entradas: 2000,
      bolsaAcumulada: 3500,
      prizes: { create: Array.from({ length: 8 }, (_, index) => ({ position: index + 1 })) },
    },
  });
  const norteNumbers = [...Array.from({ length: 10 }, (_, index) => index + 1), ...Array.from({ length: 10 }, (_, index) => index + 12)];
  await enroll(norte.id, [...banda, ...extras], norteNumbers);
  await startTournament(norte.id);
  const ready = await prisma.match.findMany({
    where: { tournamentId: norte.id, status: "ready", auto: false },
    orderBy: { matchIndex: "asc" },
  });
  for (const row of ready.slice(0, 2)) {
    await play(norte.id, row.matchKey, 0, [5, 3]);
  }

  const reto = await prisma.tournament.create({
    data: {
      name: "Reto del sábado",
      date: "2026-12-20",
      venue: "Casa de Edgar, Monterrey",
      modality: "bola10",
      raceTo: 4,
      bracketSize: 16,
      resetFinal: false,
      prizes: { create: Array.from({ length: 8 }, (_, index) => ({ position: index + 1 })) },
    },
  });
  await enroll(reto.id, banda.slice(0, 8));

  const counts = await prisma.tournament.findMany({ select: { name: true, status: true, _count: { select: { matches: true, players: true } } } });
  console.log(JSON.stringify(counts, null, 2));
}

main()
  .then(() => prisma.$disconnect())
  .catch(async (error) => {
    console.error(error);
    await prisma.$disconnect();
    process.exit(1);
  });
