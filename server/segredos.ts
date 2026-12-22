// Senhas, sessões e cifra do token do Canvas.
import { createCipheriv, createDecipheriv, createHash, randomBytes, scrypt, timingSafeEqual } from "node:crypto";
import { ErroApp } from "./erro.js";

const CUSTO = { N: 2 ** 15, r: 8, p: 3, maxmem: 64 * 1024 * 1024 };

const derivar = (senha: string, sal: Buffer) =>
  new Promise<Buffer>((ok, falha) => scrypt(senha.normalize("NFKC"), sal, 32, CUSTO, (e, k) => (e ? falha(e) : ok(k))));

/** "sal.hash" em base64 */
export async function embaralharSenha(senha: string): Promise<string> {
  const sal = randomBytes(16);
  return `${sal.toString("base64")}.${(await derivar(senha, sal)).toString("base64")}`;
}

/** Sem conta (null) faz o mesmo trabalho, para o tempo de resposta não revelar quais usuários existem */
export async function senhaConfere(senha: string, guardada: string | null): Promise<boolean> {
  const [sal, hash] = (guardada ?? "").split(".").map((x) => Buffer.from(x, "base64"));
  const calculado = await derivar(senha, guardada ? sal : randomBytes(16));
  return guardada !== null && hash?.length === calculado.length && timingSafeEqual(hash, calculado);
}

export const novaSessao = () => randomBytes(32).toString("base64url");
export const resumo = (valor: string) => createHash("sha256").update(valor).digest("hex");

function chave(): Buffer {
  const k = Buffer.from(process.env.CHAVE_TOKENS ?? "", "base64");
  if (k.length !== 32) throw new ErroApp("A chave de cifra deste servidor ainda não foi configurada", 503);
  return k;
}

/** O dono entra na cifra: um token copiado para a linha de outra pessoa não abre */
export function cifrar(texto: string, dono: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chave(), iv).setAAD(Buffer.from(dono));
  const corpo = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return Buffer.concat([iv, c.getAuthTag(), corpo]).toString("base64");
}

export function decifrar(cifrado: string, dono: string): string {
  const b = Buffer.from(cifrado, "base64");
  const d = createDecipheriv("aes-256-gcm", chave(), b.subarray(0, 12), { authTagLength: 16 }).setAAD(Buffer.from(dono));
  d.setAuthTag(b.subarray(12, 28));
  return Buffer.concat([d.update(b.subarray(28)), d.final()]).toString("utf8");
}
