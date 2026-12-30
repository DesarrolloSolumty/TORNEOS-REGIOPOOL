import { notFound } from "next/navigation";
import { displayName } from "@/lib/bracket/format";
import { scorerUrl } from "@/lib/lan";
import { prisma } from "@/lib/db";
import { qrDataUrl } from "@/lib/qr";

export const dynamic = "force-dynamic";

export default async function QrsPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({
    where: { id },
    include: { matches: { orderBy: [{ roundIndex: "asc" }, { matchIndex: "asc" }] }, players: true },
  });
  if (!tournament) notFound();
  if (tournament.mode === "express") notFound();
  const names = new Map(tournament.players.map((player) => [player.id, displayName(player)]));
  const cards = await Promise.all(
    tournament.matches
      .filter((match) => !match.auto && match.scoreToken)
      .map(async (match) => ({
        match,
        qr: await qrDataUrl(scorerUrl(match.scoreToken)),
      })),
  );

  return (
    <main>
      <header className="print:hidden">
        <h1 className="font-display text-4xl font-semibold">QRs de mesas y partidas</h1>
        <p className="mt-1 text-muted">{tournament.name}. Imprime esta hoja y pégala en cada mesa.</p>
      </header>
      <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3 print:grid-cols-2">
        {cards.map(({ match, qr }) => (
          <article key={match.id} className="flex items-center gap-3 rounded-3xl border border-line bg-card p-4">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={qr} alt={`QR de ${match.label}`} width={140} height={140} className="rounded-xl bg-white p-2" />
            <div className="min-w-0">
              <p className="font-display text-2xl font-semibold">{match.label}</p>
              <p className="text-sm">{match.tableNumber ? `Mesa ${match.tableNumber}` : "Sin mesa"}</p>
              <p className="truncate text-sm text-muted">{names.get(match.slot0PlayerId ?? "") ?? "Por definir"}</p>
              <p className="truncate text-sm text-muted">{names.get(match.slot1PlayerId ?? "") ?? "Por definir"}</p>
            </div>
          </article>
        ))}
      </div>
    </main>
  );
}
