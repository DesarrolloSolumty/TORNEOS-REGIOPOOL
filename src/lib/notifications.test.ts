import { beforeEach, describe, expect, it, vi } from "vitest";

const { sendMail, updateMany, findFirst, findMany, findUnique } = vi.hoisted(() => ({
  sendMail: vi.fn(),
  updateMany: vi.fn(),
  findFirst: vi.fn(),
  findMany: vi.fn(),
  findUnique: vi.fn(),
}));
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail }) },
}));
vi.mock("./db", () => ({
  prisma: {
    match: { updateMany, findFirst },
    player: { findMany },
    tournament: { findUnique },
  },
}));

import { smtpSettings } from "./email";
import { checkAndSendPreAlerts, isNearEnd, notifyMatchAssigned } from "./notifications";

const notice = {
  tournamentId: "t1",
  tournamentName: "Copa",
  matchKey: "W-A-1",
  label: "A1",
  tableNumber: "2",
  scorerUrl: "https://torneo.example/marcador/abc",
  players: [],
};

function ready(id: string, index: number) {
  return {
    id,
    auto: false,
    status: "ready",
    slot0PlayerId: `${id}-a`,
    slot1PlayerId: `${id}-b`,
    slot0Bye: false,
    slot1Bye: false,
    tableNumber: null,
    side: "winners",
    roundIndex: 0,
    matchIndex: index,
    label: id,
    score0: 0,
    score1: 0,
    preAlertNotifiedAt: null,
  };
}

beforeEach(() => {
  sendMail.mockReset();
  updateMany.mockReset();
  findFirst.mockReset();
  findMany.mockReset();
  findUnique.mockReset();
  process.env.SMTP_USER = "avisos@gmail.com";
  process.env.SMTP_PASS = "abcdefghijklmnop";
  delete process.env.SMTP_HOST;
  delete process.env.SMTP_PORT;
  delete process.env.SMTP_SECURE;
  delete process.env.SMTP_FROM;
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_SENDER_EMAIL;
  delete process.env.BREVO_SENDER_NAME;
  sendMail.mockResolvedValue({});
});

describe("correo SMTP", () => {
  it("usa los valores de Gmail si no hay host ni puerto", () => {
    const smtp = smtpSettings();
    expect(smtp.enabled).toBe(true);
    expect(smtp.host).toBe("smtp.gmail.com");
    expect(smtp.port).toBe(465);
    expect(smtp.secure).toBe(true);
    expect(smtp.from).toBe("Regio Pool Torneos <avisos@gmail.com>");
  });

  it("queda apagado si falta la contraseña", () => {
    delete process.env.SMTP_PASS;
    expect(smtpSettings().enabled).toBe(false);
  });
});

describe("aviso de mesa", () => {
  it("no reenvía si el aviso ya estaba reclamado", async () => {
    findFirst.mockResolvedValue({
      id: "m1",
      side: "winners",
      scoreToken: "abc",
      slot0PlayerId: "p1",
      slot1PlayerId: "p2",
      tournament: { emailNotificationsEnabled: true, raceTo: 5, losersRaceTo: null, finalRaceTo: null },
    });
    updateMany.mockResolvedValue({ count: 0 });
    await notifyMatchAssigned(notice);
    expect(sendMail).not.toHaveBeenCalled();
  });

  it("manda mesa, rival, carrera y enlaces", async () => {
    findFirst.mockResolvedValue({
      id: "m1",
      side: "losers",
      scoreToken: "abc",
      slot0PlayerId: "p1",
      slot1PlayerId: "p2",
      tournament: { emailNotificationsEnabled: true, raceTo: 7, losersRaceTo: 5, finalRaceTo: null },
    });
    updateMany.mockResolvedValue({ count: 1 });
    findMany.mockResolvedValue([
      { id: "p1", name: "Ana", nickname: null, email: "ana@correo.com" },
      { id: "p2", name: "Beto", nickname: "El Beto", email: "beto@correo.com" },
    ]);
    await notifyMatchAssigned(notice);
    expect(updateMany).toHaveBeenCalledWith({
      where: { id: "m1", assignedNotifiedAt: null },
      data: { assignedNotifiedAt: expect.any(Date) },
    });
    expect(sendMail).toHaveBeenCalledTimes(2);
    const first = sendMail.mock.calls[0]?.[0] as { subject: string; text: string; html: string; to: string };
    expect(first.to).toBe("ana@correo.com");
    expect(first.subject).toContain("mesa 2");
    expect(first.text).toContain("El Beto");
    expect(first.text).toContain("Carrera a 5");
    expect(first.text).toContain("https://torneo.example/marcador/abc");
    expect(first.html).toContain("/torneos/t1/vivo");
  });
});

describe("pre-aviso", () => {
  it("marca cerca del final según los juegos que faltan", () => {
    expect(isNearEnd(5, 4, 2, 1)).toBe(true);
    expect(isNearEnd(5, 3, 1, 1)).toBe(false);
    expect(isNearEnd(5, 3, 1, 2)).toBe(true);
    expect(isNearEnd(5, 4, 2, 0)).toBe(false);
  });

  it("no avisa si el pre-aviso está en 0", async () => {
    findUnique.mockResolvedValue({
      emailNotificationsEnabled: true,
      preAlertGamesRemaining: 0,
      raceTo: 5,
      matches: [],
      players: [],
    });
    await checkAndSendPreAlerts("t1");
    expect(updateMany).not.toHaveBeenCalled();
  });

  it("avisa a las siguientes de la fila cuando una mesa va a 1 juego", async () => {
    findUnique.mockResolvedValue({
      id: "t1",
      name: "Copa",
      emailNotificationsEnabled: true,
      preAlertGamesRemaining: 1,
      raceTo: 5,
      losersRaceTo: null,
      finalRaceTo: null,
      players: [
        { id: "n1-a", name: "Ana", nickname: null, email: "ana@correo.com" },
        { id: "n1-b", name: "Beto", nickname: null, email: null },
      ],
      matches: [
        {
          id: "live",
          auto: false,
          status: "live",
          side: "winners",
          score0: 4,
          score1: 2,
          slot0PlayerId: "x",
          slot1PlayerId: "y",
          slot0Bye: false,
          slot1Bye: false,
          tableNumber: "1",
          roundIndex: 0,
          matchIndex: 0,
        },
        ready("n1", 1),
        ready("n2", 2),
      ],
    });
    updateMany.mockResolvedValue({ count: 1 });
    await checkAndSendPreAlerts("t1");
    expect(updateMany).toHaveBeenCalledTimes(1);
    expect(updateMany.mock.calls[0]?.[0].where).toMatchObject({ id: "n1", preAlertNotifiedAt: null, tableNumber: null, status: "ready" });
    expect(sendMail).toHaveBeenCalledTimes(1);
    const mail = sendMail.mock.calls[0]?.[0] as { text: string; html: string };
    expect(mail.text).toContain("Beto");
    expect(mail.html).toContain("/torneos/t1/vivo");
  });

  it("con dos mesas por cerrar avisa a dos partidas de la fila", async () => {
    const live = (id: string, table: string) => ({
      id,
      auto: false,
      status: "live",
      side: "winners",
      score0: 3,
      score1: 1,
      slot0PlayerId: "x",
      slot1PlayerId: "y",
      slot0Bye: false,
      slot1Bye: false,
      tableNumber: table,
      roundIndex: 0,
      matchIndex: 0,
    });
    findUnique.mockResolvedValue({
      id: "t1",
      name: "Copa",
      emailNotificationsEnabled: true,
      preAlertGamesRemaining: 2,
      raceTo: 5,
      losersRaceTo: null,
      finalRaceTo: null,
      players: [],
      matches: [live("l1", "1"), live("l2", "2"), ready("n1", 1), ready("n2", 2), ready("n3", 3)],
    });
    updateMany.mockResolvedValue({ count: 1 });
    await checkAndSendPreAlerts("t1");
    expect(updateMany).toHaveBeenCalledTimes(2);
  });

  it("no reenvía si otra pulsación ya reclamó el pre-aviso", async () => {
    findUnique.mockResolvedValue({
      id: "t1",
      name: "Copa",
      emailNotificationsEnabled: true,
      preAlertGamesRemaining: 1,
      raceTo: 5,
      losersRaceTo: null,
      finalRaceTo: null,
      players: [{ id: "n1-a", name: "Ana", nickname: null, email: "ana@correo.com" }],
      matches: [
        {
          id: "live",
          auto: false,
          status: "live",
          side: "winners",
          score0: 4,
          score1: 0,
          slot0PlayerId: "x",
          slot1PlayerId: "y",
          slot0Bye: false,
          slot1Bye: false,
          tableNumber: "1",
          roundIndex: 0,
          matchIndex: 0,
        },
        ready("n1", 1),
      ],
    });
    updateMany.mockResolvedValue({ count: 0 });
    await checkAndSendPreAlerts("t1");
    expect(sendMail).not.toHaveBeenCalled();
  });
});
