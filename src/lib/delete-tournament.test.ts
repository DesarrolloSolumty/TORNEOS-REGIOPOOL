import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { PGlite } from "@electric-sql/pglite";
import { PGLiteSocketServer } from "@electric-sql/pglite-socket";

let pglite: PGlite;
let server: PGLiteSocketServer;
let tournamentId = "";

beforeAll(async () => {
  pglite = await PGlite.create();
  for (const file of [
    "prisma/migrations/20261214180000_init/migration.sql",
    "prisma/migrations/20261214220000_numero_bracket/migration.sql",
    "prisma/migrations/20261221010000_carreras_por_lado/migration.sql",
    "prisma/migrations/20261221170000_mesas_y_correo/migration.sql",
    "prisma/migrations/20261223160000_notificaciones_correo/migration.sql",
    "prisma/migrations/20261224010000_grupos_eliminacion/migration.sql",
    "prisma/migrations/20261230230000_espera_y_recanto/migration.sql",
    "prisma/migrations/20261230231000_rellenar_asignacion_mesa/migration.sql",
    "prisma/migrations/20261230233000_modo_express/migration.sql",
  ]) {
    await pglite.exec(readFileSync(file, "utf8"));
  }
  server = new PGLiteSocketServer({ db: pglite, port: 0, host: "127.0.0.1", maxConnections: 10 });
  await server.start();
  const url = `postgresql://postgres:postgres@${server.getServerConn()}/postgres?sslmode=disable&pgbouncer=true`;
  process.env.DATABASE_URL = url;
  process.env.DIRECT_URL = url;
  const { prisma } = await import("./db");
  const tournament = await prisma.tournament.create({
    data: {
      name: "Para borrar",
      date: "2026-12-21",
      modality: "bola8",
      raceTo: 5,
      losersRaceTo: 3,
      bracketSize: 16,
    },
  });
  tournamentId = tournament.id;
  await prisma.player.create({
    data: { tournamentId, name: "Ana", seed: 1, bracketNumber: 1 },
  });
}, 120_000);

afterAll(async () => {
  const { prisma } = await import("./db");
  await prisma.$disconnect();
  await server?.stop();
  await pglite?.close();
});

describe("borrar torneo", () => {
  it("borra el torneo y a sus jugadores", async () => {
    const { deleteTournament } = await import("./tournament");
    const { prisma } = await import("./db");
    await deleteTournament(tournamentId);
    expect(await prisma.tournament.findUnique({ where: { id: tournamentId } })).toBeNull();
    expect(await prisma.player.count({ where: { tournamentId } })).toBe(0);
  });
});
