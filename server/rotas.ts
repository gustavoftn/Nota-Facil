// Porta de entrada da API: a mesma para o servidor local (Express) e para a Vercel (pasta api/).
import { AJUSTES_PADRAO, validarAjustes } from "../shared/ajustes.js";
import { credenciais, executarConta, type Contexto, type Resposta } from "./contas.js";
import { ErroApp } from "./erro.js";
import { montarGuia } from "./guia.js";
import { lerPerfil, listarTermos, montarBoletim } from "./servico.js";

export type Rota = "conta" | "perfil" | "termos" | "boletim" | "guia";
const COOKIE = "nf_sessao";

async function executar(rota: Rota, corpo: unknown, ctx: Contexto): Promise<Resposta> {
  if (rota === "conta") return executarConta(corpo, ctx);
  const cred = await credenciais(ctx);
  if (rota === "perfil") return { corpo: await lerPerfil(cred) };
  if (rota === "termos") return { corpo: await listarTermos(cred) };
  if (rota === "guia") return { corpo: await montarGuia(cred, (corpo as { materiaId?: unknown } | null)?.materiaId) };
  const { ajustes } = (corpo ?? {}) as { ajustes?: Parameters<typeof validarAjustes>[1] };
  return { corpo: await montarBoletim(cred, validarAjustes(AJUSTES_PADRAO, ajustes)) };
}

function lerCookie(cabecalho: string | null): string | null {
  const par = (cabecalho ?? "").split(";").map((p) => p.trim()).find((p) => p.startsWith(COOKIE + "="));
  return par ? par.slice(COOKIE.length + 1) : null;
}

export interface Pedido {
  corpo: unknown;
  cookie: string | null;
  ip: string;
  https: boolean;
}

export async function responder(rota: Rota, p: Pedido): Promise<{ status: number; corpo: unknown; setCookie?: string }> {
  try {
    const como = (p.corpo as { como?: unknown } | null)?.como;
    const r = await executar(rota, p.corpo, { sessao: lerCookie(p.cookie), como: typeof como === "string" ? como : undefined, ip: p.ip });
    if (r.cookie === undefined) return { status: 200, corpo: r.corpo };
    const idade = r.cookie === null ? "; Max-Age=0" : r.cookie.lembrar ? `; Max-Age=${60 * 86_400}` : "";
    // HttpOnly: o JavaScript da página não lê. SameSite=Strict: outros sites não usam a sessão
    const setCookie = `${COOKIE}=${r.cookie?.valor ?? ""}; Path=/api; HttpOnly; SameSite=Strict${p.https ? "; Secure" : ""}${idade}`;
    return { status: 200, corpo: r.corpo, setCookie };
  } catch (e) {
    if (e instanceof ErroApp) return { status: e.status, corpo: { erro: e.message, codigo: e.codigo } };
    if (e instanceof Error && e.name === "TimeoutError") return { status: 504, corpo: { erro: "O Canvas demorou demais para responder" } };
    console.error(rota, e); // o detalhe fica no log; a pessoa vê uma mensagem genérica
    return { status: 500, corpo: { erro: "Algo deu errado no servidor. Tente de novo em instantes." } };
  }
}

/** Função da Vercel para uma rota */
export const naVercel = (rota: Rota) => async (request: Request): Promise<Response> => {
  const r = await responder(rota, {
    corpo: await request.json().catch(() => null),
    cookie: request.headers.get("cookie"),
    ip: request.headers.get("x-real-ip") ?? "?", // preenchido pela Vercel
    https: true,
  });
  const headers = new Headers({ "Cache-Control": "no-store" });
  if (r.setCookie) headers.set("Set-Cookie", r.setCookie);
  return Response.json(r.corpo, { status: r.status, headers });
};
