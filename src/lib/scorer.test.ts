import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

const urlFor = (address: string) => `postgresql://postgres:postgres@${address}/postgres?sslmode=disable&pgbouncer=true`;

type Scorer = typeof import("./scorer");
type Db = typeof import("./db");

let scorer: Scorer;
let db: Db;
let token = "";
let tournamentId = "";
let pglite: PGlite;
let server: PGLiteSocketServer;

beforeAll(async () => {
  pglite = await PGlite.create();
  const migrations = [
    "prisma/migrations/20261214180000_init/migration.sql",
    "prisma/migrations/20261214220000_numero_bracket/migration.sql",
    "prisma/migrations/20261221010000_carreras_por_lado/migration.sql",
    "prisma/migrations/20261221170000_mesas_y_correo/migration.sql",
    "prisma/migrations/20261223160000_notificaciones_correo/migration.sql",
    "prisma/migrations/20261224010000_grupos_eliminacion/migration.sql",
    "prisma/migrations/20261230230000_espera_y_recanto/migration.sql",
    "prisma/migrations/20261230231000_rellenar_asignacion_mesa/migration.sql",
    "prisma/migrations/20261230233000_modo_express/migration.sql",
  ];
  for (const file of migrations) await pglite.exec(readFileSync(file, "utf8"));
  server = new PGLiteSocketServer({ db: pglite, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  const url = urlFor(server.getServerConn());
  if (url.includes(":5432/") || url.endsWith(":5432")) throw new Error("El puerto 5432 no se usa.");
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = url;
  db = await import("./db");
  scorer = await import("./scorer");
  const { startTournament } = await import("./tournament");
  const tournament = await db.prisma.tournament.create({
    data: {
      name: "Prueba marcador",
      date: "2026-12-14",
      modality: "bola8",
      raceTo: 3,
      bracketSize: 16,
      prizes: { create: Array.from({ length: 8 }, (_, index) => ({ position: index + 1 })) },
    },
  });
  tournamentId = tournament.id;
  for (let seed = 1; seed <= 16; seed += 1) {
    await db.prisma.player.create({
      data: { tournamentId, name: `Jugador ${seed}`, seed, bracketNumber: seed },
    });
  }
  await startTournament(tournamentId);
  const first = await db.prisma.match.findFirstOrThrow({
    where: { tournamentId, matchKey: "W-A-1" },
  });
  token = first.scoreToken;
}, 120_000);

afterAll(async () => {
  await db?.prisma.$disconnect();
  await server?.stop();
  await pglite?.close();
});

describe("marcador con token", () => {
  it("rechaza un token inventado", async () => {
    await expect(scorer.bumpScore("token-falso", 0, 1)).rejects.toThrow(/no existe/);
  });

  it("suma puntos en paralelo sin perder toques y no pasa de la carrera", async () => {
    await scorer.startFromScorer(token);
    await Promise.all([
      scorer.bumpScore(token, 0, 1),
      scorer.bumpScore(token, 0, 1),
      scorer.bumpScore(token, 0, 1),
      scorer.bumpScore(token, 0, 1),
      scorer.bumpScore(token, 1, 1),
    ]);
    const match = await db.prisma.match.findFirstOrThrow({ where: { scoreToken: token } });
    expect(match.score0).toBe(3);
    expect(match.score1).toBe(1);
  });

  it("al terminar avanza al ganador en el cuadro", async () => {
    const finished = await scorer.finishFromScorer(token);
    expect(finished.status).toBe("done");
    expect(finished.winnerId).toBe(finished.slot0PlayerId);
    const next = await db.prisma.match.findFirstOrThrow({
      where: { tournamentId, matchKey: "W-B-1" },
    });
    expect(next.slot0PlayerId).toBe(finished.winnerId);
    const loserSlot = await db.prisma.match.findFirst({
      where: {
        tournamentId,
        OR: [{ slot0PlayerId: finished.slot1PlayerId }, { slot1PlayerId: finished.slot1PlayerId }],
        matchKey: { not: "W-A-1" },
      },
    });
    expect(loserSlot).toBeTruthy();
  });
});
