import { AJUSTES_PADRAO, validarAjustes } from "../../shared/ajustes";
import type { Ajustes, Boletim, Credenciais, Erro, Pedido, Perfil, Termo, Usuario } from "../../shared/types";

/** Conta salva neste navegador: o servidor não guarda nada */
export interface Conta extends Credenciais {
  nome: string;
}

async function chamar<T>(rota: string, pedido: Pedido): Promise<T> {
  const res = await fetch(`/api/${rota}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(pedido),
  });
  const texto = await res.text();
  let dados: T | Erro;
  try {
    dados = JSON.parse(texto) as T | Erro;
  } catch {
    // Ex.: hospedagem sem as funções da pasta api/ devolve uma página HTML
    throw new Error(
      `A API do app não respondeu neste endereço (HTTP ${res.status}). ` +
        "Se você publicou na Vercel, confira se a pasta api/ e o vercel.json foram enviados junto.",
    );
  }
  if (!res.ok) throw new Error((dados as Erro).erro ?? `Erro ${res.status}`);
  return dados as T;
}

export const api = {
  eu: (c: Credenciais) => chamar<Usuario>("eu", c),
  perfil: (c: Credenciais) => chamar<Perfil>("perfil", c),
  termos: (c: Credenciais) => chamar<Termo[]>("termos", c),
  boletim: (c: Credenciais, ajustes: Ajustes) => chamar<Boletim>("boletim", { ...c, ajustes }),
};

/** Lê/grava no localStorage sem quebrar se ele não existir */
export const local = {
  ler<T>(chave: string, padrao: T): T {
    try {
      const v = localStorage.getItem(chave);
      return v ? (JSON.parse(v) as T) : padrao;
    } catch {
      return padrao;
    }
  },
  gravar(chave: string, valor: unknown) {
    try {
      localStorage.setItem(chave, JSON.stringify(valor));
    } catch {
      /* sem espaço ou bloqueado: ignora */
    }
  },
  apagar(...chaves: string[]) {
    try {
      chaves.forEach((c) => localStorage.removeItem(c));
    } catch {
      /* ignora */
    }
  },
};

export const contaSalva = () => local.ler<Conta | null>("boletim.conta", null);
export const salvarConta = (c: Conta) => local.gravar("boletim.conta", c);
export const ajustesSalvos = () => validarAjustes(AJUSTES_PADRAO, local.ler<Partial<Ajustes>>("boletim.ajustes", {}));
export const salvarAjustes = (a: Ajustes) => local.gravar("boletim.ajustes", a);

/** Nome de exibição escolhido na aba Perfil. Vazio = usa o nome do Canvas */
export const apelidoSalvo = () => {
  const a = local.ler<{ apelido?: unknown } | null>("boletim.perfil", null)?.apelido;
  return typeof a === "string" ? a : "";
};
export const salvarApelido = (apelido: string) => local.gravar("boletim.perfil", { apelido });

/** Desconectar: apaga token e dados pessoais deste navegador (o tema fica) */
export function esquecerTudo() {
  local.apagar("boletim.conta", "boletim.ajustes", "boletim.notas", "boletim.feitos", "boletim.simulacoes", "boletim.pessoais", "boletim.grade", "boletim.perfil");
}
