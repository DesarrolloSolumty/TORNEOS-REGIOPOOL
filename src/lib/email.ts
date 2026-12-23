import nodemailer from "nodemailer";

export type SmtpSettings = {
  enabled: boolean;
  user: string;
  pass: string;
  host: string;
  port: number;
  secure: boolean;
  from: string;
};

export type EmailSettings = {
  provider: "brevo" | "smtp" | "none";
  enabled: boolean;
  brevoKey: string;
  senderEmail: string;
  senderName: string;
};

export function smtpSettings(): SmtpSettings {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS?.trim() ?? "";
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || "465");
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  const from = process.env.SMTP_FROM?.trim() || `Regio Pool Torneos <${user}>`;
  return { enabled: Boolean(user && pass), user, pass, host, port: Number.isFinite(port) ? port : 465, secure, from };
}

export function emailSettings(): EmailSettings {
  const brevoKey = process.env.BREVO_API_KEY?.trim() ?? "";
  const senderEmail = process.env.BREVO_SENDER_EMAIL?.trim() || process.env.SMTP_USER?.trim() || "";
  const senderName = process.env.BREVO_SENDER_NAME?.trim() || "Regio Pool Torneos";
  if (brevoKey && senderEmail) {
    return { provider: "brevo", enabled: true, brevoKey, senderEmail, senderName };
  }
  if (smtpSettings().enabled) {
    return { provider: "smtp", enabled: true, brevoKey, senderEmail, senderName };
  }
  return { provider: "none", enabled: false, brevoKey, senderEmail, senderName };
}

async function sendWithBrevo(
  settings: EmailSettings,
  input: { to: string; subject: string; text: string; html: string },
): Promise<{ ok: true } | { ok: false; error: string }> {
  try {
    const response = await fetch("https://api.brevo.com/v3/smtp/email", {
      method: "POST",
      headers: {
        accept: "application/json",
        "content-type": "application/json",
        "api-key": settings.brevoKey,
      },
      body: JSON.stringify({
        sender: { name: settings.senderName, email: settings.senderEmail },
        to: [{ email: input.to }],
        subject: input.subject,
        htmlContent: input.html,
        textContent: input.text,
      }),
      signal: AbortSignal.timeout(10000),
    });
    if (!response.ok) {
      const text = await response.text();
      console.error("Correo Brevo:", response.status, text);
      return { ok: false, error: "No se pudo enviar el correo con Brevo. Revisa BREVO_API_KEY y que BREVO_SENDER_EMAIL esté verificado en Brevo." };
    }
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar el correo.";
    console.error("Correo Brevo:", message);
    return { ok: false, error: "No se pudo enviar el correo con Brevo. Revisa BREVO_API_KEY y que BREVO_SENDER_EMAIL esté verificado en Brevo." };
  }
}

async function sendWithSmtp(input: { to: string; subject: string; text: string; html: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const smtp = smtpSettings();
  try {
    const transport = nodemailer.createTransport({
      host: smtp.host,
      port: smtp.port,
      secure: smtp.secure,
      auth: { user: smtp.user, pass: smtp.pass },
      connectionTimeout: 8000,
      greetingTimeout: 8000,
      socketTimeout: 10000,
    });
    await transport.sendMail({
      from: smtp.from,
      to: input.to,
      subject: input.subject,
      text: input.text,
      html: input.html,
    });
    return { ok: true };
  } catch (error) {
    const message = error instanceof Error ? error.message : "No se pudo enviar el correo.";
    console.error("Correo:", message);
    return { ok: false, error: "No se pudo enviar el correo. Revisa SMTP_USER y la contraseña de aplicación." };
  }
}

export async function sendMail(input: { to: string; subject: string; text: string; html: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const settings = emailSettings();
  if (settings.provider === "brevo") return sendWithBrevo(settings, input);
  if (settings.provider === "smtp") return sendWithSmtp(input);
  return { ok: false, error: "El correo no está configurado. Agrega BREVO_API_KEY y BREVO_SENDER_EMAIL en Render / .env." };
}

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
