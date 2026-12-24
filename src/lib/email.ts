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

export function smtpSettings(): SmtpSettings {
  const user = process.env.SMTP_USER?.trim() ?? "";
  const pass = process.env.SMTP_PASS?.trim() ?? "";
  const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
  const port = Number(process.env.SMTP_PORT || "465");
  const secure = process.env.SMTP_SECURE ? process.env.SMTP_SECURE === "true" : port === 465;
  const from = process.env.SMTP_FROM?.trim() || `Regio Pool Torneos <${user}>`;
  return { enabled: Boolean(user && pass), user, pass, host, port: Number.isFinite(port) ? port : 465, secure, from };
}

export async function sendMail(input: { to: string; subject: string; text: string; html: string }): Promise<{ ok: true } | { ok: false; error: string }> {
  const smtp = smtpSettings();
  if (!smtp.enabled) return { ok: false, error: "El correo no está configurado. Agrega SMTP_USER y SMTP_PASS en .env." };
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

export function escapeHtml(value: string): string {
  return value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
}
