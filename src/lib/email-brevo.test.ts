import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const sendMailSmtp = vi.fn();
vi.mock("nodemailer", () => ({
  default: { createTransport: () => ({ sendMail: sendMailSmtp }) },
}));

import { emailSettings, sendMail } from "./email";

const message = {
  to: "ana@correo.com",
  subject: "Mesa 2",
  text: "Tu partida ya tiene mesa.",
  html: "<p>Tu partida ya tiene mesa.</p>",
};

beforeEach(() => {
  sendMailSmtp.mockReset();
  sendMailSmtp.mockResolvedValue({});
  process.env.SMTP_USER = "avisos@gmail.com";
  process.env.SMTP_PASS = "abcdefghijklmnop";
  delete process.env.BREVO_API_KEY;
  delete process.env.BREVO_SENDER_EMAIL;
  delete process.env.BREVO_SENDER_NAME;
  vi.stubGlobal("fetch", vi.fn());
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("Brevo", () => {
  it("manda por Brevo cuando hay clave y remitente", async () => {
    process.env.BREVO_API_KEY = "xkeysib-prueba";
    process.env.BREVO_SENDER_EMAIL = "torneos@regiopool.mx";
    const fetchMock = vi.mocked(fetch);
    fetchMock.mockResolvedValue(new Response("{}", { status: 201 }));

    expect(emailSettings().provider).toBe("brevo");
    const result = await sendMail(message);
    expect(result).toEqual({ ok: true });
    expect(sendMailSmtp).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [url, init] = fetchMock.mock.calls[0] ?? [];
    expect(url).toBe("https://api.brevo.com/v3/smtp/email");
    expect(init?.method).toBe("POST");
    expect(init?.headers).toMatchObject({
      accept: "application/json",
      "content-type": "application/json",
      "api-key": "xkeysib-prueba",
    });
    expect(JSON.parse(String(init?.body))).toEqual({
      sender: { name: "Regio Pool Torneos", email: "torneos@regiopool.mx" },
      to: [{ email: "ana@correo.com" }],
      subject: "Mesa 2",
      htmlContent: "<p>Tu partida ya tiene mesa.</p>",
      textContent: "Tu partida ya tiene mesa.",
    });
  });

  it("devuelve error legible si Brevo responde mal", async () => {
    process.env.BREVO_API_KEY = "xkeysib-prueba";
    process.env.BREVO_SENDER_EMAIL = "torneos@regiopool.mx";
    vi.mocked(fetch).mockResolvedValue(new Response("unauthorized", { status: 401 }));
    const error = vi.spyOn(console, "error").mockImplementation(() => {});
    const result = await sendMail(message);
    expect(result.ok).toBe(false);
    if (!result.ok) expect(result.error).toMatch(/Brevo/);
    expect(error).toHaveBeenCalled();
    error.mockRestore();
  });

  it("prefiere Brevo aunque SMTP también esté configurado", async () => {
    process.env.BREVO_API_KEY = "xkeysib-prueba";
    vi.mocked(fetch).mockResolvedValue(new Response("{}", { status: 201 }));
    expect(emailSettings().provider).toBe("brevo");
    expect(emailSettings().senderEmail).toBe("avisos@gmail.com");
    await sendMail(message);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(sendMailSmtp).not.toHaveBeenCalled();
  });

  it("usa SMTP si no hay clave de Brevo", async () => {
    expect(emailSettings().provider).toBe("smtp");
    const result = await sendMail(message);
    expect(result).toEqual({ ok: true });
    expect(sendMailSmtp).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });
});
