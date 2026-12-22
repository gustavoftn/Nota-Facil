// Função serverless da Vercel: GET /api/saude diz se o banco e a chave deste ambiente estão configurados
import { banco } from "../server/banco.js";
import { cifrar, decifrar } from "../server/segredos.js";

export async function GET(): Promise<Response> {
  let ok = false;
  try {
    await banco().query("select 1 from usuarios, sessoes, tentativas limit 1");
    ok = decifrar(cifrar("teste", "x"), "x") === "teste";
  } catch (e) {
    console.error("saude", e);
  }
  return Response.json({ ok }, { status: ok ? 200 : 503, headers: { "Cache-Control": "no-store" } });
}
