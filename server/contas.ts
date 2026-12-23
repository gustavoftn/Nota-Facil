// Contas do app: cadastro, entrada, recuperação e dados pessoais.
import { randomUUID } from "node:crypto";
import { SENHA_MINIMA, USUARIO_VALIDO, type AcaoConta, type Conta, type ContaAberta, type Credenciais, type DadosPessoais } from "../shared/types.js";
import { banco } from "./banco.js";
import { ErroApp } from "./erro.js";
import { cifrar, decifrar, embaralharSenha, novaSessao, resumo, senhaConfere } from "./segredos.js";
import { normalizarUrl, quemSou } from "./servico.js";

/** O que veio na requisição, sem depender de Express ou Vercel */
export interface Contexto {
  /** Valor do cookie de sessão */
  sessao: string | null;
  /** Usuário que a tela está mostrando: se a sessão já é de outra pessoa, a chamada é recusada */
  como?: string;
  ip: string;
}
/** cookie: ausente = não mexe; null = apaga */
export interface Resposta {
  corpo: unknown;
  cookie?: { valor: string; lembrar: boolean } | null;
}

interface Linha {
  id: string;
  usuario: string;
  senha: string;
  canvas_url: string;
  canvas_id: string; // bigint chega como texto
  nome: string;
  token_cifrado: string;
  dados: DadosPessoais;
}
type LinhaSessao = Linha & { lembrar: boolean };

const DIAS_LEMBRAR = 60;
const LIMITE_DADOS = 500_000;
const CAMPOS_DADOS = ["ajustes", "feitos", "simulacoes", "pessoais", "grade", "perfil", "estudo", "resumos"] as const;

// ---------- leitura do pedido ----------

type Corpo = Record<string, unknown>;
const texto = (v: unknown) => (typeof v === "string" ? v : "");

function lerUsuario(c: Corpo): string {
  const u = texto(c.usuario).trim().toLowerCase();
  if (!USUARIO_VALIDO.test(u)) throw new ErroApp("O usuário deve ter de 3 a 30 letras, números, ponto, hífen ou _", 400);
  return u;
}

function lerSenhaNova(v: unknown): string {
  const s = texto(v);
  if (s.length < SENHA_MINIMA) throw new ErroApp(`A senha precisa ter pelo menos ${SENHA_MINIMA} caracteres`, 400);
  if (s.length > 200) throw new ErroApp("A senha é longa demais", 400);
  return s;
}

function lerToken(c: Corpo): string {
  const t = texto(c.token).trim();
  if (t.length < 10 || t.length > 500) throw new ErroApp("Informe o token de acesso do Canvas", 400);
  return t;
}

// ---------- apoio ----------

const paraConta = (l: Linha): Conta => ({ usuario: l.usuario, id: Number(l.canvas_id), nome: l.nome, canvasUrl: l.canvas_url });
const abrir = (l: Linha, lembrar: boolean): ContaAberta => ({ conta: paraConta(l), lembrar, dados: l.dados });

/** Conta uma tentativa e recusa se passou do limite na janela de 15 minutos */
async function limitar(chave: string, maximo: number): Promise<void> {
  const r = await banco().query<{ quantas: number }>(
    `insert into tentativas as t (chave, quantas, ate) values ($1, 1, now() + interval '15 minutes')
     on conflict (chave) do update set
       quantas = case when t.ate < now() then 1 else t.quantas + 1 end,
       ate = case when t.ate < now() then now() + interval '15 minutes' else t.ate end
     returning quantas`,
    [resumo(chave)],
  );
  if (r.rows[0].quantas > maximo) throw new ErroApp("Muitas tentativas. Espere 15 minutos e tente de novo.", 429);
}

async function criarSessao(usuarioId: string, lembrar: boolean) {
  const valor = novaSessao();
  await banco().query(
    "insert into sessoes (hash, usuario_id, lembrar, expira_em) values ($1, $2, $3, now() + make_interval(days => $4))",
    [resumo(valor), usuarioId, lembrar, lembrar ? DIAS_LEMBRAR : 1],
  );
  return { valor, lembrar };
}

async function exigirSessao(ctx: Contexto): Promise<LinhaSessao> {
  const r = ctx.sessao
    ? await banco().query<LinhaSessao>(
        "select u.*, s.lembrar from sessoes s join usuarios u on u.id = s.usuario_id where s.hash = $1 and s.expira_em > now()",
        [resumo(ctx.sessao)],
      )
    : null;
  if (!r?.rows[0] || (ctx.como !== undefined && ctx.como !== r.rows[0].usuario)) throw new ErroApp("Entre com seu usuário e senha", 401, "sessao");
  return r.rows[0];
}

/** Confere a senha de quem já está dentro, antes de uma mudança delicada */
async function exigirSenha(l: Linha, senha: unknown): Promise<void> {
  await limitar(`senha:${l.id}`, 10);
  if (!(await senhaConfere(texto(senha), l.senha))) throw new ErroApp("Senha atual incorreta", 403);
}

/** Token e endereço do Canvas da pessoa conectada */
export async function credenciais(ctx: Contexto): Promise<Credenciais> {
  const l = await exigirSessao(ctx);
  return { canvasUrl: l.canvas_url, token: abrirToken(l) };
}

function abrirToken(l: Linha): string {
  try {
    return decifrar(l.token_cifrado, l.id);
  } catch (e) {
    if (e instanceof ErroApp) throw e;
    throw new ErroApp("Não foi possível abrir seu token. Cadastre um token novo na aba Perfil.", 409);
  }
}

// ---------- ações ----------

async function criar(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const usuario = lerUsuario(c);
  const senha = lerSenhaNova(c.senha);
  const token = lerToken(c);
  const canvasUrl = normalizarUrl(c.canvasUrl);
  await limitar(`criar:${ctx.ip}`, 30);

  const existe = await banco().query("select 1 from usuarios where usuario = $1", [usuario]);
  if (existe.rowCount) throw new ErroApp("Esse usuário já existe. Escolha outro.", 409);

  const eu = await quemSou({ canvasUrl, token });
  const id = randomUUID();
  const r = await banco().query<Linha>(
    `insert into usuarios (id, usuario, senha, canvas_url, canvas_id, nome, token_cifrado)
     values ($1, $2, $3, $4, $5, $6, $7) on conflict do nothing returning *`,
    [id, usuario, await embaralharSenha(senha), canvasUrl, eu.id, eu.nome, cifrar(token, id)],
  );
  if (!r.rows[0]) {
    // Quem tem o token provou ser o dono deste Canvas: pode saber qual é o usuário
    const dono = await banco().query<{ usuario: string }>("select usuario from usuarios where canvas_url = $1 and canvas_id = $2", [canvasUrl, eu.id]);
    throw new ErroApp(
      dono.rows[0]
        ? `Este Canvas já tem uma conta aqui, com o usuário "${dono.rows[0].usuario}". Entre com ela ou use "Esqueci a senha".`
        : "Esse usuário já existe. Escolha outro.",
      409,
    );
  }
  const lembrar = c.lembrar !== false;
  return { corpo: abrir(r.rows[0], lembrar), cookie: await criarSessao(id, lembrar) };
}

async function entrar(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const usuario = texto(c.usuario).trim().toLowerCase().slice(0, 100);
  const senha = texto(c.senha).slice(0, 200);
  if (!usuario || !senha) throw new ErroApp("Informe usuário e senha", 400);
  // Por pessoa e rede, por pessoa e por rede (alto: a faculdade inteira pode sair pelo mesmo IP)
  await limitar(`entrar:${usuario}:${ctx.ip}`, 10);
  await limitar(`entrar:${usuario}`, 60);
  await limitar(`entrar-ip:${ctx.ip}`, 200);

  const r = await banco().query<Linha>("select * from usuarios where usuario = $1", [usuario]);
  const l = r.rows[0];
  if (!(await senhaConfere(senha, l?.senha ?? null))) throw new ErroApp("Usuário ou senha incorretos", 401);

  await banco().query("delete from tentativas where chave = $1 or ate < now()", [resumo(`entrar:${usuario}:${ctx.ip}`)]);
  await banco().query("delete from sessoes where expira_em < now()");
  const lembrar = c.lembrar !== false;
  return { corpo: abrir(l, lembrar), cookie: await criarSessao(l.id, lembrar) };
}

/** Esqueci a senha: um token do mesmo Canvas prova que a conta é da pessoa */
async function recuperar(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const senha = lerSenhaNova(c.senha);
  const token = lerToken(c);
  const canvasUrl = normalizarUrl(c.canvasUrl);
  await limitar(`recuperar:${ctx.ip}`, 20);

  const eu = await quemSou({ canvasUrl, token });
  const r = await banco().query<Linha>("select * from usuarios where canvas_url = $1 and canvas_id = $2", [canvasUrl, eu.id]);
  const l = r.rows[0];
  if (!l) throw new ErroApp("Não há conta criada com esse Canvas. Crie uma conta.", 404);
  await banco().query("update usuarios set senha = $2, token_cifrado = $3, nome = $4 where id = $1", [
    l.id, await embaralharSenha(senha), cifrar(token, l.id), eu.nome,
  ]);
  await banco().query("delete from sessoes where usuario_id = $1", [l.id]);
  const lembrar = c.lembrar !== false;
  return { corpo: abrir({ ...l, nome: eu.nome }, lembrar), cookie: await criarSessao(l.id, lembrar) };
}

async function sair(_c: Corpo, ctx: Contexto): Promise<Resposta> {
  if (ctx.sessao) await banco().query("delete from sessoes where hash = $1", [resumo(ctx.sessao)]);
  return { corpo: {}, cookie: null };
}

async function sessao(_c: Corpo, ctx: Contexto): Promise<Resposta> {
  const l = await exigirSessao(ctx);
  return { corpo: abrir(l, l.lembrar) };
}

async function trocarToken(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const l = await exigirSessao(ctx);
  const token = lerToken(c);
  const eu = await quemSou({ canvasUrl: l.canvas_url, token });
  if (eu.id !== Number(l.canvas_id)) throw new ErroApp(`Este token é de ${eu.nome}, não da sua conta. Gere o token com o seu login do Canvas.`, 403);
  await banco().query("update usuarios set token_cifrado = $2, nome = $3 where id = $1", [l.id, cifrar(token, l.id), eu.nome]);
  return { corpo: paraConta({ ...l, nome: eu.nome }) };
}

async function trocarSenha(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const l = await exigirSessao(ctx);
  const nova = lerSenhaNova(c.nova);
  await exigirSenha(l, c.senha);
  await banco().query("update usuarios set senha = $2 where id = $1", [l.id, await embaralharSenha(nova)]);
  await banco().query("delete from sessoes where usuario_id = $1 and hash <> $2", [l.id, resumo(ctx.sessao!)]);
  return { corpo: {} };
}

/** Grava só os campos enviados; os outros ficam como estão */
async function salvarDados(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const l = await exigirSessao(ctx);
  const recebidos = (typeof c.dados === "object" && c.dados !== null ? c.dados : {}) as Corpo;
  const novos = JSON.stringify(Object.fromEntries(CAMPOS_DADOS.filter((k) => recebidos[k] !== undefined).map((k) => [k, recebidos[k]])));
  if (novos.length > LIMITE_DADOS) throw new ErroApp("Dados grandes demais para salvar na conta", 413);
  await banco().query("update usuarios set dados = dados || $2::jsonb where id = $1", [l.id, novos]);
  return { corpo: {} };
}

async function excluir(c: Corpo, ctx: Contexto): Promise<Resposta> {
  const l = await exigirSessao(ctx);
  await exigirSenha(l, c.senha);
  await banco().query("delete from usuarios where id = $1", [l.id]); // as sessões vão junto
  return { corpo: {}, cookie: null };
}

const ACOES: Record<AcaoConta, (c: Corpo, ctx: Contexto) => Promise<Resposta>> = {
  criar, entrar, recuperar, sair, sessao, trocarToken, trocarSenha, salvarDados, excluir,
};

export async function executarConta(corpo: unknown, ctx: Contexto): Promise<Resposta> {
  const c = (typeof corpo === "object" && corpo !== null ? corpo : {}) as Corpo;
  const acao = texto(c.acao);
  if (!Object.hasOwn(ACOES, acao)) throw new ErroApp("Ação desconhecida", 400);
  return ACOES[acao as AcaoConta](c, ctx);
}
