import { notFound } from "next/navigation";
import { TvStage } from "@/components/tv-stage";
import { prisma } from "@/lib/db";
import { presentTournament } from "@/lib/present";

export const dynamic = "force-dynamic";

export async function generateMetadata({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { name: true } });
  return { title: tournament ? `Pantalla · ${tournament.name}` : "Pantalla" };
}

export default async function PantallaPage({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ rotar?: string; vista?: string }>;
}) {
  const { id } = await params;
  const query = await searchParams;
  const parsed = Number(query.rotar ?? "0");
  const initialRotar = Number.isFinite(parsed) && parsed >= 0 ? parsed : 0;
  const initialView = query.vista === "cuadro" ? "cuadro" : "tablero";
  const view = await presentTournament(id);
  if (!view || view.bundle.tournament.status === "draft") notFound();

  return (
    <TvStage
      id={id}
      title={view.bundle.tournament.name}
      size={view.bundle.def.size}
      live={view.live}
      ready={view.ready}
      done={view.done}
      byes={view.byes}
      standings={view.standings}
      losers={view.losers}
      winners={view.winners}
      grand={view.grand}
      groups={view.groups}
      format={view.bundle.tournament.format}
      initialRotar={initialRotar}
      initialView={initialView}
    />
  );
}
