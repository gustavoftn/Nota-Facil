import type { Evento, Situacao } from "../../shared/types";

export const num = (x: number, casas = 2) => x.toLocaleString("pt-BR", { maximumFractionDigits: casas });

export const ROTULO_SITUACAO: Record<Situacao, string> = {
  aprovado: "Aprovado por nota",
  pendente: "Depende do que falta",
  risco: "Não alcança a média",
};

export const ROTULO_TIPO: Record<Evento["tipo"], string> = {
  prova: "Prova",
  trabalho: "Trabalho",
  outro: "Atividade",
  pessoal: "Pessoal",
};

export function contagem(data: string, agora: number): string {
  const ms = Date.parse(data) - agora;
  if (ms <= 0) return "prazo encerrado";
  const h = Math.floor(ms / 36e5);
  if (h < 1) return `faltam ${Math.floor(ms / 6e4)} min`;
  if (h < 24) return `faltam ${h} h`;
  const d = Math.floor(h / 24);
  return d === 1 ? "amanhã" : `faltam ${d} dias`;
}

export const diaMes = (d: string) => new Date(d).toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
export const semanaHora = (d: string) =>
  new Date(d).toLocaleString("pt-BR", { weekday: "short", hour: "2-digit", minute: "2-digit" });
