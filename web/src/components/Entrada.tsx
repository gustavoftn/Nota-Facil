// Entrada no app: usuário e senha. O token do Canvas só é pedido ao criar a conta ou recuperar a senha.
import { useState, type FormEvent } from "react";
import { SENHA_MINIMA, type ContaAberta } from "../../../shared/types";
import { api, contaAntiga } from "../api";
import CampoToken, { origemCanvas } from "./CamposCanvas";

type Modo = "entrar" | "criar" | "recuperar";
const TEXTOS: Record<Modo, { titulo: string; explica: string; botao: string; enviando: string }> = {
  entrar: { titulo: "Entrar", explica: "Use o usuário e a senha que você criou no Nota Fácil.", botao: "Entrar", enviando: "Entrando…" },
  criar: {
    titulo: "Criar conta",
    explica: "Você cadastra o token do Canvas uma vez. Depois, em qualquer aparelho, entra só com usuário e senha.",
    botao: "Criar conta", enviando: "Conferindo no Canvas…",
  },
  recuperar: {
    titulo: "Criar nova senha",
    explica: "Para provar que a conta é sua, gere um token novo no Canvas e cole aqui. Ele substitui o antigo.",
    botao: "Salvar nova senha", enviando: "Conferindo no Canvas…",
  },
};

export default function Entrada({ onPronto }: { onPronto: (c: ContaAberta) => void }) {
  // Quem já usava o app com o token salvo neste navegador não precisa colar de novo
  const [antiga] = useState(contaAntiga);
  const [modo, setModo] = useState<Modo>(antiga ? "criar" : "entrar");
  const [usarAntigo, setUsarAntigo] = useState(antiga !== null);
  const [usuario, setUsuario] = useState("");
  const [senha, setSenha] = useState("");
  const [verSenha, setVerSenha] = useState(false);
  const [url, setUrl] = useState(antiga?.canvasUrl ?? "");
  const [token, setToken] = useState("");
  const [lembrar, setLembrar] = useState(true);
  const [erro, setErro] = useState("");
  const [enviando, setEnviando] = useState(false);

  const t = TEXTOS[modo];
  const comAntigo = modo === "criar" && usarAntigo && antiga !== null;

  function mudar(m: Modo) {
    setModo(m);
    setErro("");
    setSenha("");
  }

  async function enviar(e: FormEvent) {
    e.preventDefault();
    setErro("");
    setEnviando(true);
    try {
      const canvas = comAntigo ? { canvasUrl: antiga.canvasUrl, token: antiga.token } : { canvasUrl: origemCanvas(url), token: token.trim() };
      onPronto(
        modo === "entrar" ? await api.entrar({ usuario, senha, lembrar })
          : modo === "criar" ? await api.criar({ usuario, senha, lembrar, ...canvas })
            : await api.recuperar({ senha, lembrar, ...canvas }),
      );
    } catch (err) {
      setErro((err as Error).message);
      setEnviando(false);
    }
  }

  return (
    <form className="configurar cartao" onSubmit={enviar}>
      <h1>{t.titulo}</h1>
      <p>{t.explica}</p>

      {modo !== "entrar" && (comAntigo ? (
        <p className="aviso sucesso">
          O Canvas de <b>{antiga.nome}</b> já está conectado neste navegador. Falta só escolher usuário e senha.{" "}
          <button type="button" className="texto" onClick={() => setUsarAntigo(false)}>Usar outro token</button>
        </p>
      ) : (
        <>
          <label>
            Endereço do Canvas da sua instituição
            <input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="ex.: suafaculdade.instructure.com" autoComplete="url" autoCapitalize="none" spellCheck={false} required />
          </label>
          <CampoToken url={url} token={token} onToken={setToken} />
        </>
      ))}

      {modo !== "recuperar" && (
        <label>
          Usuário
          <input
            value={usuario} onChange={(e) => setUsuario(e.target.value)} autoComplete="username" autoCapitalize="none" spellCheck={false} required maxLength={30}
            {...(modo === "criar" && { minLength: 3, pattern: "[A-Za-z0-9._\\-]+", title: "Use letras sem acento, números, ponto, hífen ou _" })}
          />
        </label>
      )}
      <label>
        {modo === "recuperar" ? "Nova senha" : "Senha"}
        <input
          type={verSenha ? "text" : "password"} value={senha} onChange={(e) => setSenha(e.target.value)} required maxLength={200}
          autoComplete={modo === "entrar" ? "current-password" : "new-password"} minLength={modo === "entrar" ? undefined : SENHA_MINIMA}
        />
        {modo !== "entrar" && <small>Pelo menos {SENHA_MINIMA} caracteres. Não use a mesma senha do Canvas.</small>}
      </label>

      <div className="chips entrada-opcoes">
        <label className="chip"><input type="checkbox" checked={verSenha} onChange={(e) => setVerSenha(e.target.checked)} />Mostrar senha</label>
        <label className="chip"><input type="checkbox" checked={lembrar} onChange={(e) => setLembrar(e.target.checked)} />Continuar conectado</label>
      </div>
      {!lembrar && <p><small>Bom para computador compartilhado: você sai ao fechar o navegador.</small></p>}

      {erro && <p className="aviso perigo" role="alert">{erro}</p>}
      <button className="primario" disabled={enviando}>{enviando ? t.enviando : t.botao}</button>

      <div className="entrada-trocas">
        {modo === "entrar" ? (
          <>
            <button type="button" className="texto" onClick={() => mudar("criar")}>Criar conta</button>
            <button type="button" className="texto" onClick={() => mudar("recuperar")}>Esqueci a senha</button>
          </>
        ) : (
          <button type="button" className="texto" onClick={() => mudar("entrar")}>Já tenho conta: entrar</button>
        )}
      </div>
    </form>
  );
}
