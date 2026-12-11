// Função serverless da Vercel: POST /api/boletim
import { executar } from "../server/servico.js";

export async function POST(request: Request): Promise<Response> {
  const corpo = await request.json().catch(() => null);
  const r = await executar("boletim", corpo);
  return Response.json(r.corpo, { status: r.status, headers: { "Cache-Control": "no-store" } });
}
