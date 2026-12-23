// Guia de estudo: junta os módulos e os arquivos de uma matéria do Canvas.
import type { Credenciais, Guia, Material, ModuloEstudo, TipoMaterial } from "../shared/types.js";
import { canvas, type CanvasItem } from "./canvas.js";
import { ErroApp, SemPermissao } from "./erro.js";

/** Tarefas e questionários ficam de fora: já aparecem no Calendário */
const TIPOS: Partial<Record<CanvasItem["type"], TipoMaterial>> = {
  File: "arquivo", Page: "pagina", ExternalUrl: "link", ExternalTool: "link", Discussion: "discussao",
};

/** null = o Canvas não deixa a pessoa ver esta parte */
const seLiberado = <T>(p: Promise<T>): Promise<T | null> =>
  p.catch((e) => {
    if (e instanceof SemPermissao) return null;
    throw e;
  });

export async function montarGuia(cred: Credenciais, materiaId: unknown): Promise<Guia> {
  if (typeof materiaId !== "number" || !Number.isSafeInteger(materiaId) || materiaId <= 0) throw new ErroApp("Matéria inválida", 400);
  const curso = `${cred.canvasUrl}/courses/${materiaId}`;

  const [modulos, arquivos] = await Promise.all([
    seLiberado(canvas.modulos(cred, materiaId)),
    seLiberado(canvas.arquivos(cred, materiaId)),
  ]);
  const comItens = await Promise.all(
    (modulos ?? []).map(async (m) => ({ m, itens: m.items ?? (await seLiberado(canvas.itens(cred, materiaId, m.id))) ?? [] })),
  );

  const nosModulos = new Set<number>();
  const resultado: ModuloEstudo[] = comItens.map(({ m, itens }) => ({
    id: `m${m.id}`,
    nome: m.name.trim(),
    bloqueado: m.state === "locked",
    materiais: itens.flatMap((i): Material[] => {
      const tipo = TIPOS[i.type];
      if (!tipo || i.published === false) return [];
      if (i.type === "File" && i.content_id) nosModulos.add(i.content_id);
      // Sempre pelo Canvas: o endereço externo é texto livre do professor
      const url = i.html_url?.startsWith(cred.canvasUrl + "/") ? i.html_url : `${curso}/modules/items/${i.id}`;
      // Arquivo usa o próprio ID: continua marcado se o professor o mudar de módulo
      return [{ id: i.type === "File" && i.content_id ? `a${i.content_id}` : `i${i.id}`, nome: i.title.trim(), tipo, url }];
    }),
  }));

  const soltos = (arquivos ?? []).filter((a) => !nosModulos.has(a.id) && !a.locked_for_user);
  resultado.push({
    id: "arquivos",
    nome: "Outros arquivos",
    bloqueado: false,
    materiais: soltos
      .map((a): Material => ({ id: `a${a.id}`, nome: a.display_name, tipo: "arquivo", url: `${curso}/files/${a.id}` }))
      .sort((a, b) => a.nome.localeCompare(b.nome, "pt-BR", { numeric: true })),
  });

  return {
    modulos: resultado.filter((m) => m.materiais.length),
    semAcesso: [...(modulos ? [] : ["modulos" as const]), ...(arquivos ? [] : ["arquivos" as const])],
  };
}
