// Regras de nota usadas pelo servidor (situação) e pelo front (simulador).
// Funções puras: mesma entrada, mesma saída — fácil de testar.
import type { Materia, NotaAtividade, Situacao } from "./types.js";

/** Notas hipotéticas digitadas no simulador: id da atividade → pontos */
export type Simulacao = Record<number, number | undefined>;

export interface Resultado {
  totalPts: number;
  lancadoPts: number;
  lancadoPct: number;
  /** Aproveitamento: quanto você tirou do que já foi corrigido */
  aproveitamentoPct: number | null;
  /** null quando não dá para estimar (curso com pesos) */
  maximoPct: number | null;
  /** Lançado + o que foi digitado no simulador */
  simuladoPct: number;
  /** Pontos que ainda valem nota (sem contar reavaliação) */
  restantePts: number;
  /** Pontos que ainda faltam para a média (0 se já alcançou) */
  faltamPts: number;
  /** % de aproveitamento necessário no que resta; >100 = impossível sem reavaliação */
  precisaPct: number | null;
  situacao: Situacao;
}

const limitar = (v: number, max: number) => Math.min(max, Math.max(0, v));

/** Ganho de cada reavaliação: substitui a pior nota de tamanho parecido */
function ganhoReavaliacoes(normais: NotaAtividade[], reavs: NotaAtividade[], notaDe: (a: NotaAtividade) => number | null, valorReav: (r: NotaAtividade) => number) {
  const usadas = new Set<number>();
  let ganho = 0;
  for (const r of reavs) {
    const v = valorReav(r);
    if (v <= 0) continue;
    const candidatas = normais.filter((a) => notaDe(a) !== null && !usadas.has(a.id) && a.valor >= r.valor * 0.5);
    if (!candidatas.length) continue;
    const pior = candidatas.reduce((m, a) => (notaDe(a)! / a.valor < notaDe(m)! / m.valor ? a : m));
    usadas.add(pior.id);
    ganho += Math.max(0, Math.min(v, pior.valor) - notaDe(pior)!);
  }
  return ganho;
}

export function calcular(m: Materia, minPct: number, sim: Simulacao = {}): Resultado {
  const normais = m.notas;
  const total = normais.reduce((t, a) => t + a.valor, 0) || 100;
  const corrigidas = normais.filter((a) => a.nota !== null);
  const lancado = corrigidas.reduce((t, a) => t + a.nota!, 0);
  const corrigidoPts = corrigidas.reduce((t, a) => t + a.valor, 0);
  const pendentes = normais.filter((a) => a.nota === null);
  const restante = pendentes.reduce((t, a) => t + a.valor, 0);
  const reavsAbertas = m.reavaliacoes.filter((r) => r.nota === null);
  const aproveitamentoPct = corrigidoPts ? (lancado / corrigidoPts) * 100 : null;

  if (m.comPesos && m.notaCanvasPct !== null) {
    const pct = m.notaCanvasPct;
    return {
      totalPts: 100, lancadoPts: pct, lancadoPct: pct, aproveitamentoPct, maximoPct: null, simuladoPct: pct,
      restantePts: 0, faltamPts: Math.max(0, minPct - pct), precisaPct: null,
      situacao: pct >= minPct ? "aprovado" : "pendente",
    };
  }

  // Máximo: tudo que falta com nota cheia + reavaliações cheias
  const notaCheia = (a: NotaAtividade) => a.nota ?? a.valor;
  const maximo = lancado + restante + ganhoReavaliacoes(normais, reavsAbertas, notaCheia, (r) => r.valor);

  // Simulado: lançado + o que o aluno digitou
  const notaSim = (a: NotaAtividade) => a.nota ?? (sim[a.id] !== undefined ? limitar(sim[a.id]!, a.valor) : null);
  const simPend = pendentes.reduce((t, a) => t + (notaSim(a) ?? 0), 0);
  const simulado = lancado + simPend + ganhoReavaliacoes(normais, reavsAbertas, notaSim, (r) => limitar(sim[r.id] ?? 0, r.valor));

  const minPts = (minPct / 100) * total;
  const faltam = Math.max(0, minPts - lancado);
  const lancadoPct = (lancado / total) * 100;
  const maximoPct = Math.min(100, (maximo / total) * 100);

  return {
    totalPts: total,
    lancadoPts: lancado,
    lancadoPct,
    aproveitamentoPct,
    maximoPct,
    simuladoPct: Math.min(100, (simulado / total) * 100),
    restantePts: restante,
    faltamPts: faltam,
    precisaPct: faltam === 0 ? 0 : restante > 0 ? (faltam / restante) * 100 : null,
    situacao: lancadoPct >= minPct ? "aprovado" : maximoPct < minPct ? "risco" : "pendente",
  };
}

const semAcento = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

export function classificar(nome: string): "prova" | "trabalho" | "outro" {
  const n = semAcento(nome);
  if (/prova|avaliacao|exame|teste|quiz|reavalia|recupera|substitutiva/.test(n)) return "prova";
  if (/trabalho|lista|entrega|projeto|relatorio|pratica|exercicio|atividade|tarefa|apresentacao/.test(n)) return "trabalho";
  return "outro";
}

export function criaTesteReavaliacao(palavras: string) {
  const lista = palavras.split(",").map((p) => semAcento(p.trim())).filter(Boolean);
  return (nome: string) => lista.some((p) => semAcento(nome).includes(p));
}
