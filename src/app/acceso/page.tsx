import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { adminCookie, adminCookieValue, cookieMatches, pinDigest } from "@/lib/admin";

export const dynamic = "force-dynamic";

async function login(formData: FormData) {
  "use server";
  const pin = String(formData.get("pin") ?? "");
  const next = String(formData.get("next") ?? "/");
  const destination = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  if (!process.env.ADMIN_PIN?.trim()) redirect("/acceso?error=falta");
  const expected = await adminCookieValue();
  const got = await pinDigest(pin);
  if (!cookieMatches(got, expected)) redirect(`/acceso?error=pin&next=${encodeURIComponent(destination)}`);
  const jar = await cookies();
  jar.set(adminCookie, expected, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 24 * 60 * 60,
  });
  redirect(destination);
}

export default async function AccesoPage({ searchParams }: { searchParams: Promise<{ error?: string; next?: string }> }) {
  const query = await searchParams;
  return (
    <main className="mx-auto flex min-h-[70vh] max-w-md flex-col justify-center px-4">
      <h1 className="font-display text-4xl font-semibold">Acceso del organizador</h1>
      <p className="mt-2 text-muted">La tele y los marcadores de los jugadores no piden esta clave.</p>
      {query.error === "falta" ? <p className="mt-4 text-danger">Falta ADMIN_PIN en el servidor.</p> : null}
      {query.error === "pin" ? <p className="mt-4 text-danger">Clave incorrecta.</p> : null}
      <form action={login} className="mt-6 space-y-3">
        <input type="hidden" name="next" value={query.next ?? "/"} />
        <label className="block text-sm font-semibold">
          Clave
          <input name="pin" type="password" inputMode="numeric" autoComplete="current-password" required className="mt-1 w-full rounded-xl border border-line bg-card px-3 py-3 text-lg" />
        </label>
        <button type="submit" className="rounded-full bg-felt px-5 py-3 font-semibold text-white">
          Entrar
        </button>
      </form>
    </main>
  );
}
