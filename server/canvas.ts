// Cliente mínimo da API REST do Canvas LMS (funciona em qualquer instituição).
// Documentação: https://canvas.instructure.com/doc/api/

import type { Credenciais } from "../shared/types.js";
import { ErroApp, SemPermissao } from "./erro.js";
export type { Credenciais };

// --- só os campos que usamos ---
export interface CanvasTermo { id: number; name: string }
export interface CanvasMatricula {
  type: string;
  computed_current_score?: number | null;
  computed_final_score?: number | null;
}
export interface CanvasCurso {
  id: number;
  name?: string;
  term?: CanvasTermo;
  enrollments?: CanvasMatricula[];
  apply_assignment_group_weights?: boolean;
}
export interface CanvasEntrega {
  score: number | null;
  workflow_state: "submitted" | "unsubmitted" | "graded" | "pending_review";
  excused?: boolean | null;
}
export interface CanvasAtividade {
  id: number;
  name: string;
  points_possible: number | null;
  due_at: string | null;
  html_url: string;
  published?: boolean;
  omit_from_final_grade?: boolean;
  submission?: CanvasEntrega;
}
export interface CanvasItem {
  id: number;
  title: string;
  type: "File" | "Page" | "Discussion" | "Assignment" | "Quiz" | "SubHeader" | "ExternalUrl" | "ExternalTool";
  html_url?: string;
  /** Em itens do tipo File, é o ID do arquivo */
  content_id?: number;
  published?: boolean;
}
export interface CanvasModulo {
  id: number;
  name: string;
  state?: "locked" | "unlocked" | "started" | "completed";
  /** O Canvas omite quando o módulo é grande demais */
  items?: CanvasItem[];
}
export interface CanvasArquivo { id: number; display_name: string; locked_for_user?: boolean }
export interface CanvasUsuario { id: number; name: string; short_name?: string }
export interface CanvasPerfil extends CanvasUsuario {
  primary_email?: string | null;
  login_id?: string | null;
  avatar_url?: string | null;
}

/** GET com token + paginação automática (segue o cabeçalho Link rel="next"). */
async function get<T>(cred: Credenciais, caminho: string): Promise<T> {
  let url: string | null = `${cred.canvasUrl}/api/v1${caminho}`;
  const itens: unknown[] = [];

  while (url) {
    const res: Response = await fetch(url, {
      headers: { Authorization: `Bearer ${cred.token}`, Accept: "application/json" },
      redirect: "error", // não segue redirecionamentos para outros sites
      signal: AbortSignal.timeout(20_000),
    }).catch((e: Error) => {
      if (e.name === "TimeoutError") throw e;
      throw new ErroApp("Não foi possível falar com o Canvas. Confira o endereço da instituição.");
    });
    // 401 sem WWW-Authenticate: o token vale, mas a pessoa não pode ver este conteúdo
    if (res.status === 403 || res.status === 404 || (res.status === 401 && !res.headers.has("www-authenticate")))
      throw new SemPermissao(
        res.status === 401 ? "Token do Canvas inválido ou sem permissão. Gere um novo e troque na aba Perfil." : `O Canvas respondeu ${res.status} em ${caminho}`,
        res.status === 401 ? 401 : 502,
      );
    if (res.status === 401) throw new ErroApp("Token do Canvas inválido ou expirado. Gere um novo e troque na aba Perfil.", 401);
    if (!res.ok) throw new ErroApp(`O Canvas respondeu ${res.status} em ${caminho}`);

    const dados: unknown = await res.json().catch(() => {
      throw new ErroApp("Esse endereço não respondeu como um Canvas. Confira o endereço da instituição.");
    });
    if (!Array.isArray(dados)) return dados as T;
    itens.push(...dados);

    const prox: string | undefined = (res.headers.get("link") ?? "")
      .split(",")
      .find((parte) => parte.includes('rel="next"'));
    url = prox ? prox.slice(prox.indexOf("<") + 1, prox.indexOf(">")) : null;
    // a paginação só pode continuar no mesmo Canvas
    if (url && new URL(url).origin !== cred.canvasUrl) url = null;
  }
  return itens as T;
}

export const canvas = {
  eu: (c: Credenciais) => get<CanvasUsuario>(c, "/users/self"),
  perfil: (c: Credenciais) => get<CanvasPerfil>(c, "/users/self/profile"),
  cursos: (c: Credenciais) =>
    get<CanvasCurso[]>(c, "/courses?enrollment_state=active&include[]=term&include[]=total_scores&per_page=100"),
  atividades: (c: Credenciais, cursoId: number) =>
    get<CanvasAtividade[]>(c, `/courses/${cursoId}/assignments?include[]=submission&per_page=100`),
  modulos: (c: Credenciais, cursoId: number) => get<CanvasModulo[]>(c, `/courses/${cursoId}/modules?include[]=items&per_page=100`),
  itens: (c: Credenciais, cursoId: number, moduloId: number) =>
    get<CanvasItem[]>(c, `/courses/${cursoId}/modules/${moduloId}/items?per_page=100`),
  arquivos: (c: Credenciais, cursoId: number) => get<CanvasArquivo[]>(c, `/courses/${cursoId}/files?per_page=100`),
};
