"use client";

import { useState, useTransition } from "react";
import { sendTestEmailAction } from "@/app/actions";

export function TestEmailForm({ provider }: { provider: "brevo" | "smtp" | "none" }) {
  const [message, setMessage] = useState<string | null>(null);
  const [ok, setOk] = useState(true);
  const [pending, start] = useTransition();

  return (
    <section className="mb-4 rounded-3xl border border-line bg-card p-4">
      <p className="text-sm font-semibold">
        {provider === "brevo"
          ? "Correo activo (Brevo)"
          : provider === "smtp"
            ? "Correo activo (SMTP)"
            : "Correo sin configurar: agrega BREVO_API_KEY y BREVO_SENDER_EMAIL en Render / .env"}
      </p>
      <form
        className="mt-3 flex flex-wrap items-end gap-2"
        onSubmit={(event) => {
          event.preventDefault();
          const data = new FormData(event.currentTarget);
          start(async () => {
            const result = await sendTestEmailAction({ ok: true }, data);
            setOk(result.ok);
            setMessage(result.ok ? result.message ?? "Correo enviado." : result.message);
          });
        }}
      >
        <label className="text-sm font-semibold">
          Correo de prueba
          <input className="mt-1 block rounded-xl border border-line bg-card px-3 py-2 font-normal" name="to" type="email" required placeholder="edgar@correo.com" />
        </label>
        <button type="submit" disabled={pending} className="rounded-full bg-felt px-4 py-2 text-sm font-semibold text-white disabled:opacity-60">
          {pending ? "Enviando…" : "Enviar correo de prueba"}
        </button>
      </form>
      {message ? <p className={`mt-2 text-sm font-semibold ${ok ? "text-felt" : "text-danger"}`}>{message}</p> : null}
    </section>
  );
}
