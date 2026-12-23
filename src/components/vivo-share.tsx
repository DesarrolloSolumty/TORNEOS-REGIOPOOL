"use client";

import { useState } from "react";

export function VivoShare({ url }: { url: string }) {
  const [copied, setCopied] = useState(false);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <button
        type="button"
        className="rounded-full border border-line px-4 py-2 text-sm font-semibold"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(url);
            setCopied(true);
          } catch {
            setCopied(false);
          }
        }}
      >
        {copied ? "Enlace copiado" : "Copiar enlace del celular"}
      </button>
    </div>
  );
}
