import { audioForText, parseTtsText, TtsTimeoutError } from "@/lib/tts";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return Response.json({ error: "El texto no es válido." }, { status: 400 });
  }
  const text = parseTtsText(body);
  if (!text) return Response.json({ error: "El texto no es válido." }, { status: 400 });
  try {
    const audio = await audioForText(text);
    return new Response(new Uint8Array(audio), {
      status: 200,
      headers: {
        "Content-Type": "audio/mpeg",
        "Cache-Control": "private, max-age=300",
      },
    });
  } catch (error) {
    const timeout = error instanceof TtsTimeoutError || (error instanceof Error && /timeout|tardó/i.test(error.message));
    return Response.json({ error: "No se pudo generar la voz." }, { status: timeout ? 504 : 502 });
  }
}
