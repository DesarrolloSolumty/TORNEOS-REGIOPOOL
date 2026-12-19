import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const { id } = await context.params;
  const tournament = await prisma.tournament.findUnique({ where: { id }, select: { revision: true } });
  if (!tournament) return Response.json({ revision: 0 }, { status: 404 });
  return Response.json({ revision: tournament.revision });
}
