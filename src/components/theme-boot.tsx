"use client";

import { useRef } from "react";
import { useServerInsertedHTML } from "next/navigation";
import { themeBoot } from "@/lib/theme";

/**
 * React 19 no ejecuta un <script> que el layout pinta en el cliente y avisa en
 * consola. Este hook solo inserta el script en el HTML del servidor, dentro de
 * <head>, para que el navegador lo corra antes de pintar. En el cliente no hay
 * etiqueta script.
 */
export function ThemeBoot() {
  const inserted = useRef(false);

  useServerInsertedHTML(() => {
    if (inserted.current) return null;
    inserted.current = true;
    return <script dangerouslySetInnerHTML={{ __html: themeBoot }} />;
  });

  return null;
}
