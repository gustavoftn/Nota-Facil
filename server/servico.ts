// Consultas ao Canvas, sem estado: quem chama informa endereço e token.
import type { Ajustes, Boletim, Credenciais, Perfil, Termo, Usuario } from "../shared/types.js";
import { canvas } from "./canvas.js";
import { ErroApp } from "./erro.js";
import { eventosDoCurso, montarMateria } from "./notas.js";

/**
 * Valida o endereço do Canvas. Como o servidor faz a chamada em nome do usuário,
 * bloqueia endereços internos para não virar um proxy aberto.
 * Para testar com um Canvas falso local, defina CANVAS_DEV=http://127.0.0.1:4000
 */
export function normalizarUrl(entrada: unknown): string {
  if (typeof entrada !== "string" || !entrada.trim()) throw new ErroApp("Informe o endereço do Canvas", 400);
  let s = entrada.trim();
  if (!/^https?:\/\//i.test(s)) s = "https://" + s;
  let url: URL;
  try {
    url = new URL(s);
  } catch {
    throw new ErroApp("Endereço do Canvas inválido", 400);
  }
  if (process.env.CANVAS_DEV && url.origin === process.env.CANVAS_DEV) return url.origin;

  const h = url.hostname.toLowerCase();
  const interno =
    h === "localhost" || h.endsWith(".local") || h.endsWith(".internal") || !h.includes(".") ||
    /^(127|10|0)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) ||
    /^172\.(1[6-9]|2\d|3[01])\./.test(h) || h.startsWith("[");
  if (url.protocol !== "https:" || url.port || interno || url.username)
    throw new ErroApp("Use o endereço público do Canvas, com https:// (ex.: suafaculdade.instructure.com)", 400);
  return url.origin;
}

export async function quemSou(cred: Credenciais): Promise<Usuario> {
  const eu = await canvas.eu(cred);
  if (!Number.isSafeInteger(eu.id) || !(eu.short_name || eu.name)) throw new ErroApp("Esse endereço não respondeu como um Canvas. Confira o endereço da instituição.");
  return { id: eu.id, nome: eu.short_name || eu.name };
}

/** Foto do Canvas, só se for https e não for a imagem padrão de quem não tem foto */
function fotoDoCanvas(cred: Credenciais, avatar: string | null | undefined): string | null {
  if (!avatar || !URL.canParse(avatar, cred.canvasUrl)) return null;
  const url = new URL(avatar, cred.canvasUrl);
  if (url.protocol !== "https:" || /\/(avatar-50|dotted_pic)\.png$/.test(url.pathname)) return null;
  return url.href;
}

export async function lerPerfil(cred: Credenciais): Promise<Perfil> {
  const p = await canvas.perfil(cred);
  return {
    nome: p.name,
    email: p.primary_email || null,
    login: p.login_id || null,
    foto: fotoDoCanvas(cred, p.avatar_url),
  };
}

export async function listarTermos(cred: Credenciais): Promise<Termo[]> {
  const mapa = new Map<number, Termo>();
  for (const c of await canvas.cursos(cred)) {
    if (!c.term) continue;
    const t = mapa.get(c.term.id) ?? { id: c.term.id, nome: c.term.name, cursos: 0 };
    t.cursos++;
    mapa.set(t.id, t);
  }
  return [...mapa.values()];
}

export async function montarBoletim(cred: Credenciais, aj: Ajustes): Promise<Boletim> {
  const cursos = (await canvas.cursos(cred)).filter(
    (c) => c.name && (!aj.termos.length || (c.term && aj.termos.includes(c.term.id))),
  );
  const agora = new Date();
  const porCurso = await Promise.all(
    cursos.map(async (c) => {
      const ativ = await canvas.atividades(cred, c.id).catch(() => []);
      if (!ativ.some((a) => (a.points_possible ?? 0) > 0)) return null;
      return { materia: montarMateria(c, ativ, aj), eventos: eventosDoCurso(c, ativ, agora) };
    }),
  );
  const ok = porCurso.filter((x) => x !== null);
  return {
    atualizadoEm: agora.toISOString(),
    ajustes: aj,
    materias: ok.map((x) => x.materia).sort((a, b) => a.nome.localeCompare(b.nome)),
    eventos: ok.flatMap((x) => x.eventos).sort((a, b) => Date.parse(a.data) - Date.parse(b.data)),
  };
}
