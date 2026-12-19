import Link from "next/link";

export default function NotFound() {
  return (
    <main className="mx-auto max-w-lg px-4 py-16 text-center">
      <h1 className="font-display text-4xl font-semibold">No está esa página</h1>
      <p className="mt-2 text-muted">El torneo no existe o el enlace se cortó.</p>
      <Link href="/" className="mt-6 inline-flex rounded-full bg-felt px-4 py-2 font-semibold text-white">
        Volver al inicio
      </Link>
    </main>
  );
}
