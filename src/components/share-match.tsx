"use client";

import { useState } from "react";
import { whatsappDigits } from "@/lib/tables";

export function ShareMatch({
  url,
  tournamentName,
  label,
  tableNumber,
  contacts,
}: {
  url: string;
  tournamentName: string;
  label: string;
  tableNumber: string | null;
  contacts: { name: string; phone: string | null; email: string | null }[];
}) {
  const [copied, setCopied] = useState(false);
  const mesa = tableNumber ? `Mesa ${tableNumber}` : "sin mesa asignada";
  const text = `${tournamentName}: ${label}, ${mesa}. Marcador: ${url}`;
  const emails = contacts.map((contact) => contact.email).filter((email): email is string => Boolean(email));
  const mailto = `mailto:${emails.join(",")}?subject=${encodeURIComponent(`${tournamentName} · ${label}`)}&body=${encodeURIComponent(text)}`;

  return (
    <div className="mt-3 flex flex-wrap gap-2">
      <button
        type="button"
        className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Copiado" : "Copiar enlace"}
      </button>
      <a
        className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold"
        href={`https://wa.me/?text=${encodeURIComponent(text)}`}
        target="_blank"
        rel="noreferrer"
      >
        WhatsApp
      </a>
      {contacts.map((contact) => {
        const digits = contact.phone ? whatsappDigits(contact.phone) : null;
        if (!digits) return null;
        return (
          <a
            key={contact.name}
            className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold"
            href={`https://wa.me/${digits}?text=${encodeURIComponent(text)}`}
            target="_blank"
            rel="noreferrer"
          >
            WhatsApp {contact.name}
          </a>
        );
      })}
      <a className="rounded-full border border-line px-3 py-1.5 text-xs font-semibold" href={mailto}>
        Correo
      </a>
    </div>
  );
}
