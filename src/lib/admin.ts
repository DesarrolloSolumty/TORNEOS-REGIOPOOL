export const adminCookie = "rpt_admin";

export function adminGateEnabled(): boolean {
  return process.env.NODE_ENV === "production" || Boolean(process.env.ADMIN_PIN?.trim());
}

export async function pinDigest(pin: string): Promise<string> {
  const bytes = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(`regio-pool-torneos:${pin}`));
  return Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

export async function adminCookieValue(): Promise<string> {
  return pinDigest(process.env.ADMIN_PIN?.trim() ?? "");
}

export function cookieMatches(actual: string | undefined, expected: string): boolean {
  if (!actual || actual.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < actual.length; i += 1) diff |= actual.charCodeAt(i) ^ expected.charCodeAt(i);
  return diff === 0;
}

export function isPublicPath(pathname: string): boolean {
  if (pathname === "/" || pathname === "/acceso") return true;
  if (pathname.startsWith("/marcador/") || pathname.startsWith("/api/marcador/")) return true;
  if (/^\/api\/torneos\/[^/]+\/revision\/?$/.test(pathname)) return true;
  if (pathname === "/api/tts" || pathname === "/api/tts/") return true;
  if (/^\/torneos\/[^/]+\/pantalla\/?$/.test(pathname)) return true;
  if (/^\/torneos\/[^/]+\/bracket\/?$/.test(pathname)) return true;
  if (/^\/torneos\/[^/]+\/vivo\/?$/.test(pathname)) return true;
  if (pathname === "/icon.svg" || pathname.startsWith("/_next")) return true;
  return false;
}
