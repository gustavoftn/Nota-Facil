import { AJUSTES_PADRAO, validarAjustes } from "../../shared/ajustes";
import type { AcaoConta, Ajustes, Boletim, Conta, ContaAberta, DadosPessoais, Erro, Guia, Perfil, Termo } from "../../shared/types";

/** A sessão acabou ou agora é de outra pessoa: é preciso recomeçar */
export class SemSessao extends Error {}

/** Usuário mostrado nesta aba. Vai em toda chamada, para uma aba antiga não ler nem gravar na conta de outra pessoa */
let usuarioAtual: string | undefined;

async function chamar<T>(rota: string, pedido: object = {}, opcoes: RequestInit = {}): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api/${rota}`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ como: usuarioAtual, ...pedido }),
      ...opcoes,
    });
  } catch {
    throw new Error("Sem conexão com o app. Confira sua internet e tente de novo.");
  }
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
  if (!res.ok) {
    const { erro, codigo } = dados as Erro;
    if (codigo === "sessao") {
      if (usuarioAtual !== undefined) location.reload(); // ao abrir, o app descobre quem está conectado agora
      throw new SemSessao(erro);
    }
    throw new Error(erro ?? `Erro ${res.status}`);
  }
  return dados as T;
}

const conta = <T = unknown>(acao: AcaoConta, campos: object = {}, opcoes?: RequestInit) => chamar<T>("conta", { ...campos, acao }, opcoes);

export interface NovoAcesso { canvasUrl: string; token: string; senha: string; lembrar: boolean }

export const api = {
  sessao: () => conta<ContaAberta>("sessao"),
  entrar: (c: { usuario: string; senha: string; lembrar: boolean }) => conta<ContaAberta>("entrar", c),
  criar: (c: NovoAcesso & { usuario: string }) => conta<ContaAberta>("criar", c),
  recuperar: (c: NovoAcesso) => conta<ContaAberta>("recuperar", c),
  trocarToken: (token: string) => conta<Conta>("trocarToken", { token }),
  trocarSenha: (senha: string, nova: string) => conta("trocarSenha", { senha, nova }),
  excluir: (senha: string) => conta("excluir", { senha }),
  async sair() {
    await enviarPendentes();
    await conta("sair");
  },
  perfil: () => chamar<Perfil>("perfil"),
  termos: () => chamar<Termo[]>("termos"),
  boletim: (ajustes: Ajustes) => chamar<Boletim>("boletim", { ajustes }),
  guia: (materiaId: number) => chamar<Guia>("guia", { materiaId }),
};

const CHAVE_CONTA = "boletim.conta";
const CHAVE_PENDENTES = "boletim.pendentes";
/** Também ficam na conta, no servidor, e aparecem em qualquer aparelho */
const SINCRONIZADAS = {
  "boletim.ajustes": "ajustes",
  "boletim.feitos": "feitos",
  "boletim.simulacoes": "simulacoes",
  "boletim.pessoais": "pessoais",
  "boletim.grade": "grade",
  "boletim.perfil": "perfil",
  "boletim.estudo": "estudo",
  "boletim.resumos": "resumos",
} as const satisfies Record<string, keyof DadosPessoais>;
type Sincronizada = keyof typeof SINCRONIZADAS;
const LISTA = Object.keys(SINCRONIZADAS) as Sincronizada[];
const CHAVES_PESSOAIS = [CHAVE_CONTA, CHAVE_PENDENTES, "boletim.notas", ...LISTA];

/** true quando a pessoa escolheu não ser lembrada: tudo some ao fechar a aba */
export function contaTemporaria(): boolean {
  try {
    return sessionStorage.getItem(CHAVE_CONTA) !== null;
  } catch {
    return false;
  }
}

/** Os dados pessoais ficam no mesmo lugar que a conta */
const armazem = (chave: string) => (contaTemporaria() ? sessionStorage : localStorage);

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
      const v = JSON.stringify(valor);
      if (armazem(chave).getItem(chave) === v) return;
      armazem(chave).setItem(chave, v);
      if (chave in SINCRONIZADAS) marcarPendente(chave as Sincronizada);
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

// ---------- envio dos dados pessoais para a conta ----------

let espera: ReturnType<typeof setTimeout> | undefined;

function marcarPendente(chave: Sincronizada) {
  if (usuarioAtual === undefined) return;
  // A lista fica salva: se a aba fechar sem rede, o envio continua na próxima vez
  local.gravar(CHAVE_PENDENTES, [...new Set([...local.ler<Sincronizada[]>(CHAVE_PENDENTES, []), chave])]);
  agendar(1000);
}

function agendar(ms: number) {
  clearTimeout(espera);
  espera = setTimeout(() => enviarPendentes().catch(() => agendar(30_000)), ms);
}

async function enviarPendentes(opcoes?: RequestInit): Promise<void> {
  clearTimeout(espera);
  const chaves = local.ler<Sincronizada[]>(CHAVE_PENDENTES, []).filter((k) => k in SINCRONIZADAS);
  if (!chaves.length || usuarioAtual === undefined) return;
  const enviados = chaves.map((k) => [k, local.ler<unknown>(k, null)] as const);
  await conta("salvarDados", { dados: Object.fromEntries(enviados.map(([k, v]) => [SINCRONIZADAS[k], v])) }, opcoes);
  // O que mudou durante o envio continua pendente
  const mudou = enviados.filter(([k, v]) => JSON.stringify(local.ler<unknown>(k, null)) !== JSON.stringify(v)).map(([k]) => k);
  const novas = local.ler<Sincronizada[]>(CHAVE_PENDENTES, []).filter((k) => !chaves.includes(k));
  local.gravar(CHAVE_PENDENTES, [...novas, ...mudou]);
}

// Trocar de aplicativo ou fechar a aba: envia já (keepalive deixa terminar depois de fechar)
document.addEventListener("visibilitychange", () => {
  if (document.visibilityState === "hidden") enviarPendentes({ keepalive: true }).catch(() => agendar(1000));
});

// ---------- conta neste navegador ----------

/** Versões antigas guardavam o token no navegador. Serve só para criar a conta sem colar o token de novo */
export interface ContaAntiga { canvasUrl: string; token: string; nome: string; id?: number }
export function contaAntiga(): ContaAntiga | null {
  const c = local.ler<Partial<ContaAntiga> | null>(CHAVE_CONTA, null);
  return c && typeof c.token === "string" && typeof c.canvasUrl === "string" ? (c as ContaAntiga) : null;
}

const mesmaPessoa = (a: Conta | ContaAntiga, b: Conta) => a.canvasUrl === b.canvasUrl && (a.id !== undefined ? a.id === b.id : a.nome === b.nome);

/**
 * Coloca neste navegador a conta que acabou de abrir.
 * Se antes era outra pessoa, apaga tudo o que era dela: uma nunca vê os dados da outra.
 */
export function receberConta({ conta, lembrar, dados }: ContaAberta) {
  const anterior = local.ler<Conta | ContaAntiga | null>(CHAVE_CONTA, null);
  const mesma = anterior !== null && mesmaPessoa(anterior, conta);
  const ler = (k: string) => (mesma ? local.ler<unknown>(k, null) : null);
  const pendentes = (ler(CHAVE_PENDENTES) ?? []) as Sincronizada[];
  const notas = ler("boletim.notas");
  const finais = LISTA.map((k) => {
    const daqui = ler(k);
    const daConta = dados[SINCRONIZADAS[k]] ?? null;
    // Vale o da conta, a não ser que daqui haja uma mudança ainda não enviada
    const usarDaqui = daqui !== null && (daConta === null || pendentes.includes(k));
    return { k, valor: usarDaqui ? daqui : daConta, enviar: usarDaqui };
  });

  usuarioAtual = undefined; // o que é gravado aqui não conta como mudança da pessoa
  if (!mesma || lembrar === contaTemporaria()) esquecerTudo();
  try {
    // a conta vai primeiro: é ela que define onde o resto é gravado
    const v = JSON.stringify(conta);
    const onde = lembrar ? localStorage : sessionStorage;
    if (onde.getItem(CHAVE_CONTA) !== v) onde.setItem(CHAVE_CONTA, v);
  } catch {
    /* sem espaço ou bloqueado: vale só até recarregar */
  }
  if (notas !== null) local.gravar("boletim.notas", notas);
  for (const { k, valor } of finais) if (valor !== null) local.gravar(k, valor);
  const enviar = finais.filter((f) => f.enviar).map((f) => f.k);
  local.gravar(CHAVE_PENDENTES, enviar);
  usuarioAtual = conta.usuario;
  if (enviar.length) agendar(0);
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

/** Apaga deste navegador a conta e os dados pessoais */
export function esquecerTudo() {
  usuarioAtual = undefined;
  clearTimeout(espera);
  local.apagar(...CHAVES_PESSOAIS);
}
