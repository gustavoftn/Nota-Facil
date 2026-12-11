import type { Ajustes } from "./types.js";

export const AJUSTES_PADRAO: Ajustes = {
  notaMinimaPct: 60,
  escala: 100,
  termos: [],
  palavrasReavaliacao: "reavaliação, recuperação, exame final, substitutiva",
  atualizarMin: 15,
};

/** Aceita só valores válidos; o resto fica como estava */
export function validarAjustes(atual: Ajustes, novo: Partial<Ajustes> = {}): Ajustes {
  const a = { ...atual };
  if (novo.escala === 10 || novo.escala === 100) a.escala = novo.escala;
  if (typeof novo.notaMinimaPct === "number" && Number.isFinite(novo.notaMinimaPct))
    a.notaMinimaPct = Math.min(100, Math.max(0, novo.notaMinimaPct));
  if (Array.isArray(novo.termos)) a.termos = novo.termos.map(Number).filter((n) => Number.isInteger(n) && n > 0);
  if (typeof novo.palavrasReavaliacao === "string") a.palavrasReavaliacao = novo.palavrasReavaliacao.slice(0, 300);
  if (typeof novo.atualizarMin === "number" && Number.isFinite(novo.atualizarMin))
    a.atualizarMin = Math.min(240, Math.max(5, Math.round(novo.atualizarMin)));
  return a;
}
