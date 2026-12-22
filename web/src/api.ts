import { AJUSTES_PADRAO, validarAjustes } from "../../shared/ajustes";
import type { Ajustes, Boletim, Credenciais, Erro, Pedido, Perfil, Termo, Usuario } from "../../shared/types";

/** Conta salva neste navegador: o servidor não guarda nada */
export interface Conta extends Credenciais {
  nome: string;
  /** Ausente em contas salvas por versões antigas (o App completa ao abrir) */
  id?: number;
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

const CHAVE_CONTA = "boletim.conta";
const CHAVE_TEMA = "boletim.tema";
const CHAVES_PESSOAIS = [CHAVE_CONTA, "boletim.ajustes", "boletim.notas", "boletim.feitos", "boletim.simulacoes", "boletim.pessoais", "boletim.grade", "boletim.perfil"];

/** true quando a pessoa escolheu não ser lembrada: tudo some ao fechar a aba */
export function contaTemporaria(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_CONTA) !== null;
  } catch {
    return false;
  }
}

/** Os dados pessoais ficam no mesmo lugar que a conta; o tema fica sempre no navegador */
const armazem = (chave: string) => (chave !== CHAVE_TEMA && contaTemporaria() ? sessionStorage : localStorage);

/** Lê/grava no navegador sem quebrar se o armazenamento não existir */
export const local = {
  ler<T>(chave: string, padrao: T): T {
    try {
      const v = armazem(chave).getItem(chave);
      return v ? (JSON.parse(v) as T) : padrao;
    } catch {
      return padrao;
    }
  },
  gravar(chave: string, valor: unknown) {
    try {
      armazem(chave).setItem(chave, JSON.stringify(valor));
    } catch {
      /* sem espaço ou bloqueado: ignora */
    }
  },
  apagar(...chaves: string[]) {
    try {
      chaves.forEach((c) => {
        localStorage.removeItem(c);
        sessionStorage.removeItem(c);
      });
    } catch {
      /* ignora */
    }
  },
};

export const contaSalva = () => local.ler<Conta | null>(CHAVE_CONTA, null);

/** Mesma pessoa? Sem o ID (conta salva por versão antiga), compara pelo nome */
export const mesmaPessoa = (a: Conta, b: Conta) =>
  a.canvasUrl === b.canvasUrl && (a.id !== undefined && b.id !== undefined ? a.id === b.id : a.nome === b.nome);

/**
 * Salva a conta e devolve true se é outra pessoa.
 * Nesse caso apaga antes tudo o que era da anterior, para uma nunca ver os dados da outra.
 */
export function salvarConta(c: Conta, lembrar = !contaTemporaria()): boolean {
  const anterior = contaSalva();
  const outra = !anterior || !mesmaPessoa(anterior, c);
  const manter = outra ? [] : CHAVES_PESSOAIS.map((k) => [k, local.ler<unknown>(k, null)] as const).filter(([, v]) => v !== null);
  esquecerTudo();
  try {
    // a conta vai primeiro: é ela que define onde o resto é gravado
    (lembrar ? localStorage : sessionStorage).setItem(CHAVE_CONTA, JSON.stringify(c));
  } catch {
    /* sem espaço ou bloqueado: a conta vale só até recarregar */
  }
  for (const [k, v] of manter) if (k !== CHAVE_CONTA) local.gravar(k, v);
  return outra;
}

/** Avisa quando outra aba entra, sai ou troca de conta */
export function aoMudarContaEmOutraAba(fazer: () => void): () => void {
  const ouvir = (e: StorageEvent) => {
    if (e.storageArea === localStorage && (e.key === CHAVE_CONTA || e.key === null) && !contaTemporaria()) fazer();
  };
  window.addEventListener("storage", ouvir);
  return () => window.removeEventListener("storage", ouvir);
}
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
  local.apagar(...CHAVES_PESSOAIS);
}
