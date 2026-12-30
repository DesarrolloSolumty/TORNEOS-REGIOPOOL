import { notFound } from "next/navigation";
import { LiveRefresh } from "@/components/live-refresh";
import { QrOverlay } from "@/components/qr-overlay";
import { TournamentFrame } from "@/components/tournament-frame";
import { modalityLabel } from "@/lib/catalog";
import { prisma } from "@/lib/db";

export default async function TournamentLayout({
  children,
  params,
}: {
  children: React.ReactNode;
  params: Promise<{ id: string }>;
}) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({
    where: { id },
    select: { id: true, name: true, modality: true, revision: true, mode: true },
  });
  if (!tournament) notFound();

  return (
    <TournamentFrame id={tournament.id} name={tournament.name} modality={modalityLabel(tournament.modality)} express={tournament.mode === "express"}>
      <LiveRefresh tournamentId={tournament.id} revision={tournament.revision} />
      <QrOverlay />
      {children}
    </TournamentFrame>
  );
}
